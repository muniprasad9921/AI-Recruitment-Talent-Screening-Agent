"""Pydantic v2 contracts for TalentFlow AI Copilot API endpoints."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class CopilotChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    stream: bool = False


class CopilotActionConfirmRequest(BaseModel):
    action_id: str
    decision: Literal["approve", "cancel"]


class CopilotFeedbackRequest(BaseModel):
    conversation_id: str
    message_id: str
    rating: Literal["helpful", "not_helpful"]
    comment: Optional[str] = Field(default=None, max_length=1000)


class CopilotSuggestion(BaseModel):
    id: str
    label: str
    prompt: str
    category: str


class CopilotStatusResponse(BaseModel):
    database_backend: str
    gemini_configured: bool
    gemini_model: str
    provider_mode: str
    langgraph_available: bool
    calendar_provider_configured: bool
    email_provider_configured: bool
    missing_credentials: List[str]
    active_org_id: str
    active_user_id: str
    active_role: str


class CopilotResponsePayload(BaseModel):
    conversation_id: str
    message_id: str
    intent: str
    agent_name: str
    provider_mode: str
    orchestrator: str
    latency_ms: int
    short_answer: str
    tables: List[Dict[str, Any]] = []
    candidate_cards: List[Dict[str, Any]] = []
    grounding_items: List[Dict[str, Any]] = []
    sources: List[Dict[str, Any]] = []
    warnings: List[str] = []
    recommendations: List[str] = []
    detailed_analysis: Optional[str] = None
    pending_action: Optional[Dict[str, Any]] = None
    tool_result: Optional[Dict[str, Any]] = None
    context_state: Dict[str, Any] = {}
