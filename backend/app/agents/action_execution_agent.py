"""Action Execution Agent: validates permissions, missing details & stages confirmations."""

from __future__ import annotations

import re
import uuid
from typing import Any, Dict

from app.services.copilot.context_manager import ContextManager
from app.services.copilot.data_retrieval_service import DataRetrievalService
from app.services.copilot.intent_classifier import IntentResult
from app.services.copilot.permission_validator import (
    PermissionErrorCopilot,
    PermissionValidator,
)
from app.services.copilot.tool_execution_service import ToolExecutionService


async def run_action_execution_agent(
    *,
    query: str,
    intent: IntentResult,
    conversation_id: str,
    retriever: DataRetrievalService,
    tool_service: ToolExecutionService,
    context_state: Dict[str, Any],
    role: str,
) -> Dict[str, Any]:
    cand = await retriever.find_candidate_by_text(query)
    if not cand:
        cid = ContextManager.get_focused_candidate_id(context_state)
        cand = await retriever.get_candidate_by_id(cid) if cid else None

    job = await retriever.find_job_by_text(query)
    if not job:
        jid = ContextManager.get_active_job_id(context_state)
        job = await retriever.get_job_by_id(jid) if jid else None

    q_l = query.lower()

    # 1. Draft candidate email
    if intent.intent == "recruitment_communication":
        try:
            PermissionValidator.require_tool_permission(role, "draft_candidate_email")
        except PermissionErrorCopilot as exc:
            return _permission_denied_response(str(exc))

        if not cand:
            return _missing_info_response(
                "Please specify which candidate to draft the email for.",
                "Candidate reference missing.",
            )
        subject = f"Interview Invitation — {job.title if job else 'TalentFlow AI'}"
        body = (
            f"Hi {cand.full_name.split()[0]},\n\n"
            f"We would love to invite you to the next stage for the {job.title if job else 'open'} role. "
            "Please share two preferred times that work for you.\n\nBest regards,\nRecruiting Team"
        )
        pending = await tool_service.stage_pending_action(
            conversation_id=conversation_id,
            tool_name="draft_candidate_email",
            summary=f"Save interview invitation email draft for {cand.full_name} (NOT sent automatically)",
            arguments={"candidate_id": cand.id, "subject": subject, "body": body},
            idempotency_key=f"{conversation_id}:email:{cand.id}:{uuid.uuid4().hex[:6]}",
        )
        return {
            "short_answer": f"I prepared an email draft for {cand.full_name}. Confirm below to save it to Communications.",
            "pending_action": _serialize_pending(pending),
            "warnings": ["Email will be saved as a draft ONLY — EMAIL_API_KEY is not configured for sending."],
            "grounding_items": [{"kind": "verified", "detail": f"Recipient verified from database: {cand.email}."}],
            "sources": [{"label": f"Candidate: {cand.full_name}", "type": "database"}],
            "candidate_cards": [],
            "tables": [],
            "recommendations": ["Review the draft subject and body carefully before approving."],
            "context_updates": {"focused_candidate_id": cand.id, "focused_candidate_name": cand.full_name},
        }

    # 2. Schedule interview (strictly requires candidate + date/time + interviewer!)
    if intent.intent == "interview_scheduling":
        try:
            PermissionValidator.require_tool_permission(role, "schedule_interview")
        except PermissionErrorCopilot as exc:
            return _permission_denied_response(str(exc))

        time_match = re.search(r"(\d{1,2}(?::\d{2})?\s*(?:am|pm))", q_l)
        has_date = any(k in q_l for k in ("tomorrow", "today", "2026-", "monday", "tuesday", "wednesday", "thursday", "friday"))
        interviewer_match = re.search(r"with interviewer\s+([a-zA-Z\s]+)", query, re.IGNORECASE)

        missing = []
        if not cand:
            missing.append("candidate name")
        if not (has_date and time_match):
            missing.append("date and time")
        if not interviewer_match:
            missing.append("interviewer name")

        if missing:
            return _missing_info_response(
                f"Before I can schedule an interview, please provide: {', '.join(missing)}. "
                "I will never claim an interview is scheduled until all details are confirmed and saved.",
                f"Missing required scheduling details: {', '.join(missing)}.",
            )

        when = f"{'Tomorrow' if 'tomorrow' in q_l else 'Requested date'} at {time_match.group(1).upper()}"
        interviewer = interviewer_match.group(1).strip()
        pending = await tool_service.stage_pending_action(
            conversation_id=conversation_id,
            tool_name="schedule_interview",
            summary=f"Schedule interview for {cand.full_name} ({when}) with {interviewer}",
            arguments={
                "candidate_id": cand.id,
                "scheduled_at": when,
                "interviewer": interviewer,
                "stage_label": "Interview",
                "format": "Video",
            },
            idempotency_key=f"{conversation_id}:iv:{cand.id}:{when}:{uuid.uuid4().hex[:6]}",
        )
        return {
            "short_answer": f"Ready to schedule interview for {cand.full_name} ({when}) with {interviewer}. Please confirm.",
            "pending_action": _serialize_pending(pending),
            "warnings": ["External calendar invite sync requires CALENDAR_OAUTH_CLIENT_ID configuration."],
            "grounding_items": [{"kind": "verified", "detail": f"Candidate {cand.full_name} verified in your organization."}],
            "sources": [{"label": "Interviews Service", "type": "tool"}],
            "candidate_cards": [],
            "tables": [],
            "recommendations": ["Confirm only after checking interviewer availability."],
            "context_updates": {"focused_candidate_id": cand.id},
        }

    # 3. Move candidate stage (confirmation required!)
    if intent.target_stage:
        try:
            PermissionValidator.require_tool_permission(role, "move_candidate_stage")
        except PermissionErrorCopilot as exc:
            return _permission_denied_response(str(exc))

        if not cand:
            return _missing_info_response(
                f"Please specify which candidate to move to {intent.target_stage}.",
                "Candidate reference missing.",
            )

        pending = await tool_service.stage_pending_action(
            conversation_id=conversation_id,
            tool_name="move_candidate_stage",
            summary=f"Move {cand.full_name} to '{intent.target_stage}' stage",
            arguments={"candidate_id": cand.id, "target_stage": intent.target_stage},
            idempotency_key=f"{conversation_id}:move:{cand.id}:{intent.target_stage}",
        )
        return {
            "short_answer": (
                f"Action staged for confirmation: move {cand.full_name} to **{intent.target_stage}**. "
                "Please approve before the database is updated."
            ),
            "pending_action": _serialize_pending(pending),
            "warnings": ["Consequential pipeline mutations require explicit recruiter confirmation."],
            "grounding_items": [{"kind": "verified", "detail": f"Verified candidate {cand.full_name} belongs to your organization."}],
            "sources": [{"label": "Pipeline Tool", "type": "tool"}],
            "candidate_cards": [],
            "tables": [],
            "recommendations": ["Click 'Approve & Execute' only if ready to advance this candidate."],
            "context_updates": {"focused_candidate_id": cand.id, "focused_candidate_name": cand.full_name},
        }

    # 4. Add recruiter note (non-destructive direct execution allowed if permitted)
    if "note" in q_l:
        try:
            PermissionValidator.require_tool_permission(role, "add_recruiter_note")
        except PermissionErrorCopilot as exc:
            return _permission_denied_response(str(exc))

        if not cand:
            return _missing_info_response(
                "Please specify which candidate should receive the note.",
                "Candidate reference missing.",
            )
        note_text = query.split(":", 1)[1].strip() if ":" in query else query
        res = await tool_service.execute_tool(
            "add_recruiter_note", {"candidate_id": cand.id, "note": note_text}
        )
        return {
            "short_answer": res.get("message") or res.get("error") or "Operation completed.",
            "tool_result": res,
            "grounding_items": [{"kind": "verified" if res.get("success") else "missing", "detail": res.get("message") or res.get("error", "")}],
            "sources": [{"label": f"Candidate: {cand.full_name}", "type": "database"}],
            "candidate_cards": [],
            "tables": [],
            "warnings": [] if res.get("success") else [res.get("error", "Failed")],
            "recommendations": [],
            "context_updates": {"focused_candidate_id": cand.id},
        }

    return _missing_info_response(
        "Please clarify the exact recruitment action (candidate, job, stage, or details).",
        "Insufficient parameters to execute action safely.",
    )


def _serialize_pending(p: Any) -> Dict[str, Any]:
    return {
        "id": p.id,
        "tool_name": p.tool_name,
        "summary": p.summary,
        "arguments": p.arguments,
        "status": p.status,
    }


def _missing_info_response(message: str, detail: str) -> Dict[str, Any]:
    return {
        "short_answer": message,
        "warnings": [detail],
        "grounding_items": [{"kind": "missing", "detail": detail}],
        "sources": [],
        "candidate_cards": [],
        "tables": [],
        "recommendations": [],
        "context_updates": {},
    }


def _permission_denied_response(message: str) -> Dict[str, Any]:
    return {
        "short_answer": f"Action blocked: {message}",
        "warnings": ["Role-based permission check prevented execution."],
        "grounding_items": [{"kind": "verified", "detail": "Enforced by PermissionValidator before touching database."}],
        "sources": [],
        "candidate_cards": [],
        "tables": [],
        "recommendations": ["Ask a workspace Owner, Admin, or Recruiter to perform this action."],
        "context_updates": {},
    }
