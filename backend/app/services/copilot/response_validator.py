"""Validates outgoing Copilot responses against accuracy, grounding & honesty rules."""

from __future__ import annotations

from typing import Any, Dict

from app.services.copilot.evidence_grounding_service import EvidenceGroundingService


class ResponseValidator:
    """Prevents fake success claims, protected-attribute leakage, and empty answers."""

    @staticmethod
    def validate(payload: Dict[str, Any]) -> Dict[str, Any]:
        validated = dict(payload)
        short = str(validated.get("short_answer") or "").strip()
        if not short:
            validated["short_answer"] = (
                "I could not find enough authorized information to answer reliably. "
                "Please clarify the job, candidate, or action you need."
            )

        # Fairness check on response summary
        validated["short_answer"] = EvidenceGroundingService.sanitize_for_fairness(
            validated["short_answer"]
        )

        # Ensure warnings list exists
        validated.setdefault("warnings", [])
        validated.setdefault("grounding_items", [])
        validated.setdefault("sources", [])
        validated.setdefault("candidate_cards", [])
        validated.setdefault("tables", [])
        validated.setdefault("recommendations", [])

        # Safety check: never claim an email was sent unless confirmed by provider
        if "email has been sent" in validated["short_answer"].lower():
            tool_res = validated.get("tool_result") or {}
            if not tool_res.get("email_sent"):
                validated["short_answer"] = validated["short_answer"].replace(
                    "email has been sent", "email draft has been saved (not sent yet)"
                )
                validated["warnings"].append(
                    "Outbound email delivery was not confirmed; saved as draft only."
                )

        return validated
