from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.db.redis import ping_redis
from app.db.session import ping_database

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("/live", summary="Liveness probe")
async def health_live() -> dict[str, Any]:
    """Confirms the FastAPI process is running (no external dependency checks)."""
    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/ready", summary="Readiness probe")
async def health_ready() -> JSONResponse:
    """Checks connectivity to PostgreSQL and Redis without crashing if offline."""
    db_ok, db_error = await ping_database()
    redis_ok, redis_error = await ping_redis()

    all_ok = db_ok and redis_ok
    payload = {
        "status": "ok" if all_ok else "degraded",
        "checks": {
            "database": {
                "status": "ok" if db_ok else "unavailable",
                **({"detail": db_error} if db_error else {}),
            },
            "redis": {
                "status": "ok" if redis_ok else "unavailable",
                **({"detail": redis_error} if redis_error else {}),
            },
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    return JSONResponse(
        status_code=status.HTTP_200_OK if all_ok else status.HTTP_503_SERVICE_UNAVAILABLE,
        content=payload,
    )
