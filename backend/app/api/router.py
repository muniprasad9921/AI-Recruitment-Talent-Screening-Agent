from fastapi import APIRouter

from app.api.v1 import health
from app.modules.copilot.router import router as copilot_router

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(copilot_router)
