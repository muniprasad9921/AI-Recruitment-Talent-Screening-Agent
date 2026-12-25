"""Centralized Gemini API gateway with SecretStr safety, error taxonomy & fallback."""

from __future__ import annotations

import asyncio
from typing import Any, Dict, Optional

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger("agents.llm_gateway")


def _classify_gemini_error(exc: Exception) -> tuple[str, str]:
    """Map SDK exceptions to safe, recruiter-friendly categories without exposing secrets."""
    raw = str(exc).lower()
    if isinstance(exc, asyncio.TimeoutError) or "timeout" in raw:
        return "timeout", "Gemini API request timed out."
    if any(k in raw for k in ("api_key_invalid", "api key not valid", "invalid api key", "unauthenticated", "401", "403")):
        return "invalid_key", "Gemini API key was rejected by Google API (invalid, expired, or lacking API permissions)."
    if any(k in raw for k in ("resource_exhausted", "quota", "rate limit", "429")):
        return "quota_exceeded", "Gemini API quota or rate limit exceeded."
    if any(k in raw for k in ("not found", "404", "no longer available", "not supported for generatecontent")):
        return "model_not_found", "Configured Gemini model is unavailable or unsupported for this key."
    if "503" in raw or "unavailable" in raw:
        return "service_unavailable", "Gemini API is temporarily unavailable; please try again shortly."
    return "api_error", f"Gemini API call failed ({exc.__class__.__name__})."


class GeminiGateway:
    """Single shared wrapper around ``google-genai`` SDK.

    Never logs or returns API key material. Callers automatically fall back to
    deterministic DB-grounded responses when ``generate_grounded_text`` returns ``None``.
    """

    def __init__(self) -> None:
        self.settings = get_settings()
        self.last_error_category: Optional[str] = None
        self.last_error_message: Optional[str] = None

    @property
    def is_live(self) -> bool:
        return self.settings.gemini_configured

    @property
    def provider_mode(self) -> str:
        return "gemini_live" if self.is_live else "grounded_deterministic_fallback"

    def _build_client(self) -> Any:
        from google import genai

        api_key = self.settings.gemini_api_key.get_secret_value().strip()
        return genai.Client(api_key=api_key)

    async def test_connection(self) -> Dict[str, Any]:
        """Run a minimal, safe connectivity probe without exposing key material."""
        if not self.is_live:
            return {
                "configured": False,
                "connected": False,
                "model": self.settings.gemini_model,
                "error_category": "missing_key",
                "message": "GEMINI_API_KEY is not configured in backend/.env.",
            }

        try:
            from google.genai import types

            client = self._build_client()

            def _ping() -> str:
                resp = client.models.generate_content(
                    model=self.settings.gemini_model,
                    contents="Reply with exactly: OK",
                    config=types.GenerateContentConfig(temperature=0.0, max_output_tokens=8),
                )
                return (resp.text or "").strip()

            output = await asyncio.wait_for(
                asyncio.to_thread(_ping),
                timeout=min(self.settings.gemini_timeout_seconds, 15.0),
            )
            return {
                "configured": True,
                "connected": bool(output),
                "model": self.settings.gemini_model,
                "error_category": None if output else "empty_response",
                "message": "Gemini API connection succeeded." if output else "Gemini returned an empty response.",
            }
        except Exception as exc:
            cat, msg = _classify_gemini_error(exc)
            logger.warning("gemini_connection_test_failed", category=cat, model=self.settings.gemini_model)
            return {
                "configured": True,
                "connected": False,
                "model": self.settings.gemini_model,
                "error_category": cat,
                "message": msg,
            }

    async def generate_grounded_text(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        context_json: str,
        temperature: float = 0.2,
    ) -> Optional[str]:
        """Generate grounded synthesis via Gemini API with retries, timeout & safe errors."""
        self.last_error_category = None
        self.last_error_message = None

        if not self.is_live:
            self.last_error_category = "missing_key"
            self.last_error_message = "GEMINI_API_KEY is not configured."
            return None

        try:
            from google.genai import types
        except ImportError:
            self.last_error_category = "sdk_missing"
            self.last_error_message = "google-genai package is not installed."
            logger.warning("google_genai_not_installed")
            return None

        prompt = (
            f"{system_instruction}\n\n"
            f"<VERIFIED_RECRUITMENT_DATA>\n{context_json}\n</VERIFIED_RECRUITMENT_DATA>\n\n"
            f"<USER_REQUEST>\n{user_prompt}\n</USER_REQUEST>"
        )

        client = self._build_client()

        for attempt in range(2):
            try:
                def _call() -> str:
                    resp = client.models.generate_content(
                        model=self.settings.gemini_model,
                        contents=prompt,
                        config=types.GenerateContentConfig(temperature=temperature),
                    )
                    return resp.text or ""

                text = await asyncio.wait_for(
                    asyncio.to_thread(_call),
                    timeout=self.settings.gemini_timeout_seconds,
                )
                return text.strip() or None
            except Exception as exc:
                cat, msg = _classify_gemini_error(exc)
                self.last_error_category = cat
                self.last_error_message = msg
                logger.warning(
                    "gemini_call_failed_attempt",
                    attempt=attempt + 1,
                    category=cat,
                    model=self.settings.gemini_model,
                )
                # Do not retry deterministic auth/model failures
                if cat in {"invalid_key", "model_not_found"}:
                    return None
                await asyncio.sleep(0.4 * (attempt + 1))

        return None
