from functools import lru_cache
from pathlib import Path
from typing import List, Literal

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_ROOT.parent
DEFAULT_SQLITE_PATH = BACKEND_ROOT / "data" / "talentflow_copilot.db"


class Settings(BaseSettings):
    """Typed application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=(BACKEND_ROOT / ".env", REPO_ROOT / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = "TalentFlow AI"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    app_debug: bool = True
    app_version: str = "0.2.0"
    api_v1_prefix: str = "/api/v1"

    # Server
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000

    # Logging
    log_level: str = "INFO"
    log_format: Literal["console", "json"] = "console"

    # CORS — explicit allowlist (comma-separated string)
    cors_allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Primary Database (PostgreSQL + pgvector in production)
    database_url: str = (
        "postgresql+asyncpg://talentflow:talentflow_dev_password_change_me"
        "@localhost:5432/talentflow_ai"
    )
    database_echo: bool = False
    database_pool_size: int = 10
    database_max_overflow: int = 20

    # Local dev SQLite fallback for Copilot tables when PostgreSQL is unavailable
    copilot_use_local_sqlite_fallback: bool = True
    copilot_local_sqlite_url: str = f"sqlite+aiosqlite:///{DEFAULT_SQLITE_PATH.as_posix()}"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # Gemini AI Configuration (SecretStr prevents accidental repr/log leakage)
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_timeout_seconds: float = 25.0

    # External integration flags (checked transparently by Copilot tools)
    email_api_key: SecretStr = SecretStr("")
    calendar_oauth_client_id: str = ""

    @field_validator("log_level")
    @classmethod
    def normalize_log_level(cls, value: str) -> str:
        return value.upper().strip()

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_allowed_origins.split(",") if o.strip()]
        if self.app_env == "production" and "*" in origins:
            raise ValueError("Wildcard CORS origin '*' is not permitted in production.")
        return origins

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key.get_secret_value().strip())

    @property
    def email_configured(self) -> bool:
        return bool(self.email_api_key.get_secret_value().strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
