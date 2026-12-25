import asyncio
from typing import Optional

from redis.asyncio import Redis

from app.core.config import Settings, get_settings

_redis_client: Optional[Redis] = None


def init_redis(settings: Optional[Settings] = None) -> Redis:
    """Initialize the shared async Redis client."""
    global _redis_client
    cfg = settings or get_settings()
    _redis_client = Redis.from_url(
        cfg.redis_url,
        encoding="utf-8",
        decode_responses=True,
        socket_connect_timeout=2,
        socket_timeout=2,
    )
    return _redis_client


def get_redis() -> Redis:
    if _redis_client is None:
        return init_redis()
    return _redis_client


async def close_redis() -> None:
    """Close the Redis client pool cleanly during shutdown."""
    global _redis_client
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None


async def ping_redis() -> tuple[bool, Optional[str]]:
    """Lightweight Redis ping probe for readiness checks."""
    try:
        client = get_redis()
        result = await asyncio.wait_for(client.ping(), timeout=2.0)
        return bool(result), None
    except Exception as exc:
        return False, exc.__class__.__name__
