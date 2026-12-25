from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, get_logger
from app.core.middleware import RequestContextMiddleware
from app.db.redis import close_redis, init_redis
from app.db.session import dispose_db_engine, init_db_engine
from app.modules.copilot.db import dispose_copilot_db, init_copilot_db


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Manage startup and shutdown lifecycle for database and Redis pools."""
    settings: Settings = app.state.settings
    logger = get_logger("lifespan")

    init_db_engine(settings)
    init_redis(settings)
    if settings.app_env != "test":
        await init_copilot_db()
    logger.info(
        "application_started",
        app=settings.app_name,
        env=settings.app_env,
        version=settings.app_version,
        cors_origins=settings.cors_origins_list,
    )
    try:
        yield
    finally:
        await dispose_copilot_db()
        await close_redis()
        await dispose_db_engine()
        logger.info("application_stopped", app=settings.app_name)


def create_app(settings: Settings | None = None) -> FastAPI:
    """FastAPI application factory."""
    cfg = settings or get_settings()
    configure_logging(cfg)

    app = FastAPI(
        title=f"{cfg.app_name} API",
        version=cfg.app_version,
        debug=cfg.app_debug,
        openapi_url="/openapi.json" if not cfg.is_production else None,
        docs_url="/docs" if not cfg.is_production else None,
        redoc_url="/redoc" if not cfg.is_production else None,
        lifespan=lifespan,
    )
    app.state.settings = cfg

    # Request ID + structured access logging middleware
    app.add_middleware(RequestContextMiddleware)

    # Strict CORS configuration for local dev / configured origins only
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "Idempotency-Key",
            "X-Request-ID",
            "X-Org-Id",
            "X-User-Id",
            "X-User-Role",
        ],
        expose_headers=["X-Request-ID"],
    )

    register_exception_handlers(app)
    app.include_router(api_router, prefix=cfg.api_v1_prefix)

    @app.get("/", tags=["Root"], include_in_schema=False)
    async def root() -> dict[str, str]:
        return {
            "service": cfg.app_name,
            "version": cfg.app_version,
            "docs": "/docs",
            "health": f"{cfg.api_v1_prefix}/health/live",
        }

    return app


app = create_app()
