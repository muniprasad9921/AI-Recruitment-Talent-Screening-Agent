from unittest.mock import AsyncMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def test_app():
    settings = Settings(
        app_env="test",
        app_debug=False,
        log_format="json",
        cors_allowed_origins="http://localhost:3000",
    )
    return create_app(settings)


async def test_health_live(test_app):
    async with AsyncClient(
        transport=ASGITransport(app=test_app), base_url="http://testserver"
    ) as client:
        response = await client.get("/api/v1/health/live")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "TalentFlow AI"
    assert "X-Request-ID" in response.headers


async def test_health_ready_all_ok(test_app):
    with (
        patch("app.api.v1.health.ping_database", new=AsyncMock(return_value=(True, None))),
        patch("app.api.v1.health.ping_redis", new=AsyncMock(return_value=(True, None))),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=test_app), base_url="http://testserver"
        ) as client:
            response = await client.get("/api/v1/health/ready")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["checks"]["database"]["status"] == "ok"
    assert body["checks"]["redis"]["status"] == "ok"


async def test_health_ready_degraded(test_app):
    with (
        patch(
            "app.api.v1.health.ping_database",
            new=AsyncMock(return_value=(False, "ConnectionRefusedError")),
        ),
        patch("app.api.v1.health.ping_redis", new=AsyncMock(return_value=(True, None))),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=test_app), base_url="http://testserver"
        ) as client:
            response = await client.get("/api/v1/health/ready")

    assert response.status_code == 503
    body = response.json()
    assert body["status"] == "degraded"
    assert body["checks"]["database"]["status"] == "unavailable"
    assert body["checks"]["redis"]["status"] == "ok"


async def test_not_found_rfc9457(test_app):
    async with AsyncClient(
        transport=ASGITransport(app=test_app), base_url="http://testserver"
    ) as client:
        response = await client.get("/api/v1/does-not-exist")

    assert response.status_code == 404
    assert response.headers["content-type"].startswith("application/problem+json")
    body = response.json()
    assert body["code"] == "HTTP_404"
    assert body["request_id"]
