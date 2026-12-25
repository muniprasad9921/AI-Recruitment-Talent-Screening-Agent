"""FastAPI router for the TalentFlow AI Advanced Recruitment Copilot."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.llm_gateway import GeminiGateway
from app.agents.recruitment_orchestrator import LANGGRAPH_AVAILABLE, RecruitmentOrchestrator
from app.agents.resume_intelligence_agent import extract_text_from_upload
from app.core.config import get_settings
from app.modules.copilot.db import get_copilot_backend_name, get_copilot_session
from app.modules.copilot.models import CopilotPendingAction
from app.modules.copilot.schemas import (
    CopilotActionConfirmRequest,
    CopilotChatRequest,
    CopilotFeedbackRequest,
    CopilotStatusResponse,
    CopilotSuggestion,
)
from app.services.copilot.conversation_service import ConversationService
from app.services.copilot.permission_validator import PermissionErrorCopilot
from app.services.copilot.tool_execution_service import ToolExecutionService

router = APIRouter(prefix="/copilot", tags=["AI Copilot"])


class RequestActor:
    """Tenant + user + RBAC identity extracted from request headers (dev-safe defaults).

    In production auth middleware replaces these with verified JWT claims.
    """

    def __init__(self, org_id: str, user_id: str, role: str) -> None:
        self.org_id = org_id
        self.user_id = user_id
        self.role = role


def get_actor(
    x_org_id: str = Header(default="org-acme", alias="X-Org-Id"),
    x_user_id: str = Header(default="user-hannah", alias="X-User-Id"),
    x_user_role: str = Header(default="recruiter", alias="X-User-Role"),
) -> RequestActor:
    return RequestActor(
        org_id=x_org_id.strip() or "org-acme",
        user_id=x_user_id.strip() or "user-hannah",
        role=x_user_role.strip().lower() or "recruiter",
    )


QUICK_SUGGESTIONS: List[CopilotSuggestion] = [
    CopilotSuggestion(
        id="find-best",
        label="Find Best Candidates",
        prompt="Find the best candidates for our Senior UI/UX Designer position.",
        category="Matching",
    ),
    CopilotSuggestion(
        id="analyse-resume",
        label="Analyse Resume",
        prompt="Analyse Rahul's resume and summarise the candidate.",
        category="Resume",
    ),
    CopilotSuggestion(
        id="match-job",
        label="Match Candidate to Job",
        prompt="Find candidates who have Python, React and more than 3 years of experience.",
        category="Search",
    ),
    CopilotSuggestion(
        id="screening-q",
        label="Generate Screening Questions",
        prompt="Create five screening questions for Senior Backend Engineer.",
        category="Screening",
    ),
    CopilotSuggestion(
        id="interview-q",
        label="Prepare Interview Questions",
        prompt="Prepare an interview plan for Priya Nair for Senior Backend Engineer.",
        category="Interviews",
    ),
    CopilotSuggestion(
        id="feedback-sum",
        label="Summarise Interview Feedback",
        prompt="Summarise interview feedback for Aisha Rahman.",
        category="Interviews",
    ),
    CopilotSuggestion(
        id="funnel",
        label="Analyse Recruitment Funnel",
        prompt="How many candidates are currently waiting for interviews?",
        category="Analytics",
    ),
    CopilotSuggestion(
        id="pending-reviews",
        label="Find Pending Reviews",
        prompt="Give me a summary of our active jobs.",
        category="Pipeline",
    ),
    CopilotSuggestion(
        id="draft-email",
        label="Draft Candidate Email",
        prompt="Prepare an interview invitation email for Marcus Bennett.",
        category="Comms",
    ),
    CopilotSuggestion(
        id="bottlenecks",
        label="Identify Recruitment Bottlenecks",
        prompt="Why are candidates getting stuck in the recruitment process?",
        category="Analytics",
    ),
]


@router.get("/status", response_model=CopilotStatusResponse)
async def copilot_status(actor: RequestActor = Depends(get_actor)) -> CopilotStatusResponse:
    settings = get_settings()
    llm = GeminiGateway()
    db_backend = get_copilot_backend_name()

    missing: List[str] = []
    if not llm.is_live:
        missing.append("GEMINI_API_KEY")
    if db_backend != "postgresql":
        missing.append("DATABASE_URL (PostgreSQL + pgvector)")
    if not settings.email_configured:
        missing.append("EMAIL_API_KEY")
    if not settings.calendar_oauth_client_id:
        missing.append("CALENDAR_OAUTH_CLIENT_ID")

    return CopilotStatusResponse(
        database_backend=db_backend,
        gemini_configured=llm.is_live,
        gemini_model=settings.gemini_model,
        provider_mode=llm.provider_mode,
        langgraph_available=LANGGRAPH_AVAILABLE,
        calendar_provider_configured=bool(settings.calendar_oauth_client_id),
        email_provider_configured=settings.email_configured,
        missing_credentials=missing,
        active_org_id=actor.org_id,
        active_user_id=actor.user_id,
        active_role=actor.role,
    )


@router.get("/gemini/test", summary="Safe Gemini API connectivity probe")
async def test_gemini_connection() -> Dict[str, Any]:
    """Tests configured Gemini credentials without exposing key material."""
    return await GeminiGateway().test_connection()


@router.get("/suggestions", response_model=List[CopilotSuggestion])
async def get_suggestions() -> List[CopilotSuggestion]:
    return QUICK_SUGGESTIONS


@router.post("/chat")
async def copilot_chat(
    body: CopilotChatRequest,
    actor: RequestActor = Depends(get_actor),
    session: AsyncSession = Depends(get_copilot_session),
) -> Any:
    orchestrator = RecruitmentOrchestrator(
        session, org_id=actor.org_id, user_id=actor.user_id, role=actor.role
    )
    result = await orchestrator.handle_message(
        query=body.message,
        conversation_id=body.conversation_id,
    )

    if not body.stream:
        return result

    async def event_stream():
        meta = {
            "conversation_id": result["conversation_id"],
            "message_id": result["message_id"],
            "intent": result["intent"],
            "agent_name": result["agent_name"],
            "provider_mode": result["provider_mode"],
        }
        yield f"event: meta\ndata: {json.dumps(meta)}\n\n"
        text = result.get("short_answer", "")
        chunk_size = 32
        for i in range(0, len(text), chunk_size):
            yield f"event: token\ndata: {json.dumps({'delta': text[i:i + chunk_size]})}\n\n"
        yield f"event: final\ndata: {json.dumps(result)}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.post("/chat/upload")
async def copilot_chat_upload(
    file: UploadFile = File(...),
    message: str = Form(default="Analyse this resume and summarise the candidate."),
    conversation_id: str | None = Form(default=None),
    actor: RequestActor = Depends(get_actor),
    session: AsyncSession = Depends(get_copilot_session),
) -> Dict[str, Any]:
    filename = file.filename or "attachment"
    lower = filename.lower()
    if not (lower.endswith(".pdf") or lower.endswith(".docx") or lower.endswith(".txt")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF, DOCX, and TXT attachments are supported.",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Attachment exceeds the 10 MB size limit.",
        )

    try:
        extracted_text, _kind = extract_text_from_upload(filename, raw_bytes)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to parse document '{filename}': {exc.__class__.__name__}.",
        ) from exc

    orchestrator = RecruitmentOrchestrator(
        session, org_id=actor.org_id, user_id=actor.user_id, role=actor.role
    )
    return await orchestrator.handle_message(
        query=message,
        conversation_id=conversation_id,
        attachment_name=filename,
        attachment_text=extracted_text,
    )


@router.get("/conversations")
async def list_conversations(
    actor: RequestActor = Depends(get_actor),
    session: AsyncSession = Depends(get_copilot_session),
) -> Dict[str, Any]:
    svc = ConversationService(session, actor.org_id, actor.user_id)
    convs = await svc.list_conversations()
    return {
        "data": [
            {
                "id": c.id,
                "title": c.title,
                "context_state": c.context_state,
                "updated_at": c.updated_at.isoformat() if c.updated_at else None,
            }
            for c in convs
        ]
    }


@router.get("/conversations/{conversation_id}")
async def get_conversation_detail(
    conversation_id: str,
    actor: RequestActor = Depends(get_actor),
    session: AsyncSession = Depends(get_copilot_session),
) -> Dict[str, Any]:
    svc = ConversationService(session, actor.org_id, actor.user_id)
    conv = await svc.get_conversation(conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    msgs = await svc.get_messages(conv.id)
    return {
        "id": conv.id,
        "title": conv.title,
        "context_state": conv.context_state,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "intent": m.intent,
                "agent_name": m.agent_name,
                "provider_mode": m.provider_mode,
                "structured_payload": m.structured_payload,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in msgs
        ],
    }


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(
    conversation_id: str,
    actor: RequestActor = Depends(get_actor),
    session: AsyncSession = Depends(get_copilot_session),
) -> Dict[str, Any]:
    svc = ConversationService(session, actor.org_id, actor.user_id)
    deleted = await svc.delete_conversation(conversation_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return {"deleted": True, "conversation_id": conversation_id}


@router.post("/actions/confirm")
async def confirm_action(
    body: CopilotActionConfirmRequest,
    actor: RequestActor = Depends(get_actor),
    session: AsyncSession = Depends(get_copilot_session),
) -> Dict[str, Any]:
    stmt = select(CopilotPendingAction).where(
        CopilotPendingAction.id == body.action_id,
        CopilotPendingAction.org_id == actor.org_id,
    )
    action = (await session.execute(stmt)).scalar_one_or_none()
    if not action:
        raise HTTPException(status_code=404, detail="Pending action not found.")

    if action.status != "pending":
        return {
            "action_id": action.id,
            "status": action.status,
            "duplicate_prevented": True,
            "result": action.result_payload,
        }

    if body.decision == "cancel":
        action.status = "cancelled"
        action.resolved_at = datetime.now(timezone.utc)
        action.result_payload = {"success": False, "message": "Action cancelled by recruiter."}
        await session.commit()
        return {"action_id": action.id, "status": "cancelled", "result": action.result_payload}

    tool_service = ToolExecutionService(session, actor.org_id, actor.user_id, actor.role)
    try:
        result = await tool_service.execute_tool(action.tool_name, action.arguments or {})
    except PermissionErrorCopilot as exc:
        action.status = "failed"
        action.resolved_at = datetime.now(timezone.utc)
        action.result_payload = {"success": False, "error": str(exc)}
        await session.commit()
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    action.status = "executed" if result.get("success") else "failed"
    action.resolved_at = datetime.now(timezone.utc)
    action.result_payload = result
    await session.commit()
    return {"action_id": action.id, "status": action.status, "result": result}


@router.post("/feedback")
async def submit_feedback(
    body: CopilotFeedbackRequest,
    actor: RequestActor = Depends(get_actor),
    session: AsyncSession = Depends(get_copilot_session),
) -> Dict[str, Any]:
    svc = ConversationService(session, actor.org_id, actor.user_id)
    conv = await svc.get_conversation(body.conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    rec = await svc.record_feedback(
        conversation_id=body.conversation_id,
        message_id=body.message_id,
        rating=body.rating,
        comment=body.comment,
    )
    return {"id": rec.id, "rating": rec.rating, "recorded": True}
