"""Database bootstrap for Copilot & recruitment tables (PostgreSQL or local SQLite)."""

from __future__ import annotations

from collections.abc import AsyncGenerator
from pathlib import Path
from typing import Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings
from app.core.logging import get_logger
from app.modules.copilot.models import CopilotBase

logger = get_logger("copilot.db")

_copilot_engine: Optional[AsyncEngine] = None
_copilot_session_factory: Optional[async_sessionmaker[AsyncSession]] = None
_active_backend: str = "uninitialized"


async def init_copilot_db(force_url: Optional[str] = None) -> str:
    """Connect to PostgreSQL when available, or local SQLite fallback for zero-Docker dev."""
    global _copilot_engine, _copilot_session_factory, _active_backend
    settings = get_settings()

    if force_url:
        target_url = force_url
        _active_backend = "sqlite_test" if target_url.startswith("sqlite") else "postgresql"
    else:
        target_url = settings.database_url
        _active_backend = "postgresql" if target_url.startswith("postgres") else "sqlite_local"

    if target_url.startswith("postgres") and not force_url:
        try:
            probe_engine = create_async_engine(
                target_url,
                pool_pre_ping=True,
                connect_args={"timeout": 2, "command_timeout": 5},
            )
            async with probe_engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
            _copilot_engine = probe_engine
            _active_backend = "postgresql"
        except Exception as exc:
            if not settings.copilot_use_local_sqlite_fallback:
                raise
            logger.warning(
                "postgres_unavailable_using_local_sqlite_for_copilot",
                reason=exc.__class__.__name__,
            )
            target_url = settings.copilot_local_sqlite_url
            _active_backend = "sqlite_local"

    if _copilot_engine is None:
        if target_url.startswith("sqlite") and ":memory:" not in target_url:
            db_path = target_url.replace("sqlite+aiosqlite:///", "", 1)
            Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        _copilot_engine = create_async_engine(target_url, echo=False, future=True)

    _copilot_session_factory = async_sessionmaker(
        bind=_copilot_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    async with _copilot_engine.begin() as conn:
        await conn.run_sync(CopilotBase.metadata.create_all)

    # Seed sample multi-tenant dev data only if empty and NOT an external prod Postgres
    if _active_backend in {"sqlite_local", "sqlite_test"}:
        from app.modules.copilot.seed import seed_copilot_database

        async with _copilot_session_factory() as session:
            await seed_copilot_database(session)

    logger.info("copilot_db_ready", backend=_active_backend)
    return _active_backend


def get_copilot_backend_name() -> str:
    return _active_backend


async def dispose_copilot_db() -> None:
    global _copilot_engine, _copilot_session_factory, _active_backend
    if _copilot_engine is not None:
        await _copilot_engine.dispose()
        _copilot_engine = None
        _copilot_session_factory = None
        _active_backend = "uninitialized"


async def get_copilot_session() -> AsyncGenerator[AsyncSession, None]:
    if _copilot_session_factory is None:
        await init_copilot_db()
    assert _copilot_session_factory is not None
    async with _copilot_session_factory() as session:
        yield session
