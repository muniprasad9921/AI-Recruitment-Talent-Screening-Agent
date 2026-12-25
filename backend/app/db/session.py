import asyncio
from collections.abc import AsyncGenerator
from typing import Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import Settings, get_settings

_engine: Optional[AsyncEngine] = None
_session_factory: Optional[async_sessionmaker[AsyncSession]] = None


def init_db_engine(settings: Optional[Settings] = None) -> AsyncEngine:
    """Create the shared async SQLAlchemy engine and session factory."""
    global _engine, _session_factory
    cfg = settings or get_settings()
    _engine = create_async_engine(
        cfg.database_url,
        echo=cfg.database_echo,
        pool_size=cfg.database_pool_size,
        max_overflow=cfg.database_max_overflow,
        pool_pre_ping=True,
        connect_args={"timeout": 2, "command_timeout": 5},
    )
    _session_factory = async_sessionmaker(
        bind=_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )
    return _engine


def get_engine() -> AsyncEngine:
    if _engine is None:
        return init_db_engine()
    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    if _session_factory is None:
        init_db_engine()
    assert _session_factory is not None
    return _session_factory


async def dispose_db_engine() -> None:
    """Dispose the database engine pool cleanly during application shutdown."""
    global _engine, _session_factory
    if _engine is not None:
        await _engine.dispose()
        _engine = None
        _session_factory = None


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Yield an async database session."""
    factory = get_session_factory()
    async with factory() as session:
        yield session


async def set_tenant_context(session: AsyncSession, org_id: str) -> None:
    """Set transaction-local tenant ID for PostgreSQL Row-Level Security (RLS).

    Uses ``is_local=true`` so the setting resets automatically when the
    transaction ends (safe with connection pools and PgBouncer transaction mode).
    """
    await session.execute(
        text("SELECT set_config('app.current_tenant_id', :org_id, true)"),
        {"org_id": org_id},
    )


async def ping_database() -> tuple[bool, Optional[str]]:
    """Lightweight connectivity probe for readiness checks."""
    try:
        engine = get_engine()

        async def _check() -> None:
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))

        await asyncio.wait_for(_check(), timeout=2.5)
        return True, None
    except Exception as exc:
        return False, exc.__class__.__name__
