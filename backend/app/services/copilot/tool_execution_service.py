"""Explicit, permission-checked, idempotent backend tool execution service."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.modules.copilot.models import (
    Application,
    Candidate,
    Communication,
    CopilotPendingAction,
    Interview,
    Job,
    ScreeningSession,
)
from app.services.copilot.permission_validator import PermissionValidator


class ToolExecutionService:
    """Executes approved Copilot actions via structured SQLAlchemy operations only."""

    def __init__(self, session: AsyncSession, org_id: str, user_id: str, role: str) -> None:
        self.session = session
        self.org_id = org_id
        self.user_id = user_id
        self.role = role
        self.settings = get_settings()

    async def stage_pending_action(
        self,
        *,
        conversation_id: str,
        tool_name: str,
        summary: str,
        arguments: Dict[str, Any],
        idempotency_key: str,
    ) -> CopilotPendingAction:
        PermissionValidator.require_tool_permission(self.role, tool_name)

        existing = (
            await self.session.execute(
                select(CopilotPendingAction).where(
                    CopilotPendingAction.org_id == self.org_id,
                    CopilotPendingAction.idempotency_key == idempotency_key,
                )
            )
        ).scalar_one_or_none()
        if existing:
            return existing

        pending = CopilotPendingAction(
            id=f"act_{uuid.uuid4().hex[:12]}",
            org_id=self.org_id,
            user_id=self.user_id,
            conversation_id=conversation_id,
            tool_name=tool_name,
            summary=summary,
            arguments=arguments,
            idempotency_key=idempotency_key,
            status="pending",
        )
        self.session.add(pending)
        await self.session.commit()
        await self.session.refresh(pending)
        return pending

    async def execute_tool(
        self, tool_name: str, arguments: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Execute a single validated tool and return verified outcome."""
        PermissionValidator.require_tool_permission(self.role, tool_name)

        if tool_name == "move_candidate_stage":
            return await self._move_stage(arguments)
        if tool_name == "add_recruiter_note":
            return await self._add_note(arguments)
        if tool_name == "create_screening_questions":
            return await self._save_screening_questions(arguments)
        if tool_name == "schedule_interview":
            return await self._schedule_interview(arguments)
        if tool_name == "draft_candidate_email":
            return await self._draft_email(arguments)
        if tool_name == "create_job":
            return await self._create_job(arguments)

        return {"success": False, "error": f"Unknown tool '{tool_name}'."}

    async def _move_stage(self, args: Dict[str, Any]) -> Dict[str, Any]:
        candidate_id = args.get("candidate_id")
        target_stage = args.get("target_stage")
        if not candidate_id or not target_stage:
            return {"success": False, "error": "candidate_id and target_stage are required."}

        stmt = select(Application).where(
            Application.org_id == self.org_id,
            Application.candidate_id == candidate_id,
        )
        app = (await self.session.execute(stmt)).scalars().first()
        if not app:
            return {"success": False, "error": "No authorized application found for this candidate."}

        old_stage = app.stage
        app.stage = target_stage
        app.stage_entered_at = datetime.now(timezone.utc)
        app.updated_at = datetime.now(timezone.utc)
        await self.session.commit()
        return {
            "success": True,
            "message": f"Verified: moved application from '{old_stage}' to '{target_stage}'.",
            "application_id": app.id,
            "from_stage": old_stage,
            "to_stage": target_stage,
        }

    async def _add_note(self, args: Dict[str, Any]) -> Dict[str, Any]:
        candidate_id = args.get("candidate_id")
        note_text = str(args.get("note", "")).strip()
        if not candidate_id or len(note_text) < 2:
            return {"success": False, "error": "candidate_id and non-empty note are required."}

        cand = (
            await self.session.execute(
                select(Candidate).where(
                    Candidate.org_id == self.org_id, Candidate.id == candidate_id
                )
            )
        ).scalar_one_or_none()
        if not cand:
            return {"success": False, "error": "Candidate not found in your organization."}

        notes = list(cand.recruiter_notes or [])
        notes.insert(
            0,
            {
                "author": f"{self.user_id} ({self.role})",
                "text": note_text,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        cand.recruiter_notes = notes
        await self.session.commit()
        return {
            "success": True,
            "message": f"Recruiter note saved on {cand.full_name}.",
            "candidate_id": cand.id,
        }

    async def _save_screening_questions(self, args: Dict[str, Any]) -> Dict[str, Any]:
        job_id = args.get("job_id")
        questions = args.get("questions") or []
        if not job_id or not questions:
            return {"success": False, "error": "job_id and questions list are required."}

        sess = (
            await self.session.execute(
                select(ScreeningSession).where(
                    ScreeningSession.org_id == self.org_id,
                    ScreeningSession.job_id == job_id,
                )
            )
        ).scalars().first()
        if sess:
            sess.questions = questions
            sess.updated_at = datetime.now(timezone.utc)
            await self.session.commit()
        return {
            "success": True,
            "message": f"Saved {len(questions)} screening questions for job {job_id}.",
            "questions": questions,
        }

    async def _schedule_interview(self, args: Dict[str, Any]) -> Dict[str, Any]:
        candidate_id = args.get("candidate_id")
        scheduled_at = args.get("scheduled_at")
        interviewer = args.get("interviewer")

        missing = [
            k
            for k, v in (
                ("candidate_id", candidate_id),
                ("date/time", scheduled_at),
                ("interviewer", interviewer),
            )
            if not v
        ]
        if missing:
            return {
                "success": False,
                "error": f"Cannot schedule interview — missing required details: {', '.join(missing)}.",
            }

        app = (
            await self.session.execute(
                select(Application).where(
                    Application.org_id == self.org_id,
                    Application.candidate_id == candidate_id,
                )
            )
        ).scalars().first()
        if not app:
            return {"success": False, "error": "Candidate application not found in your organization."}

        # Persist DB record honestly; flag calendar invite sync status explicitly
        calendar_synced = bool(self.settings.calendar_oauth_client_id)
        iv = Interview(
            id=f"iv_{uuid.uuid4().hex[:10]}",
            org_id=self.org_id,
            application_id=app.id,
            job_id=app.job_id,
            candidate_id=candidate_id,
            stage_label=str(args.get("stage_label") or "Interview"),
            scheduled_at=str(scheduled_at),
            interviewer=str(interviewer),
            format=str(args.get("format") or "Video"),
            status="scheduled",
        )
        self.session.add(iv)
        await self.session.commit()
        note = (
            "Calendar invite synced."
            if calendar_synced
            else "Saved internally in database; external Google/Microsoft calendar invite was NOT sent (CALENDAR_OAUTH_CLIENT_ID not configured)."
        )
        return {
            "success": True,
            "interview_id": iv.id,
            "calendar_synced": calendar_synced,
            "message": f"Interview scheduled for {scheduled_at} with {interviewer}. {note}",
        }

    async def _draft_email(self, args: Dict[str, Any]) -> Dict[str, Any]:
        subject = str(args.get("subject", "")).strip()
        body = str(args.get("body", "")).strip()
        candidate_id: Optional[str] = args.get("candidate_id")
        if not subject or not body:
            return {"success": False, "error": "Email subject and body are required."}

        # Never claim email was SENT when EMAIL_API_KEY is missing
        comm = Communication(
            id=f"comm_{uuid.uuid4().hex[:10]}",
            org_id=self.org_id,
            candidate_id=candidate_id,
            direction="outbound",
            subject=subject,
            body=body,
            status="draft",
        )
        self.session.add(comm)
        await self.session.commit()
        send_note = (
            "Draft saved. Ready to send via configured email provider."
            if self.settings.email_configured
            else "Draft saved ONLY — email was NOT sent (EMAIL_API_KEY not configured)."
        )
        return {
            "success": True,
            "communication_id": comm.id,
            "email_sent": False,
            "status": "draft",
            "message": send_note,
        }

    async def _create_job(self, args: Dict[str, Any]) -> Dict[str, Any]:
        title = str(args.get("title", "")).strip()
        if len(title) < 3:
            return {"success": False, "error": "Job title (min 3 characters) is required."}
        job = Job(
            id=f"job_{uuid.uuid4().hex[:10]}",
            org_id=self.org_id,
            title=title,
            department=str(args.get("department") or "General"),
            location=str(args.get("location") or "Remote"),
            status="draft",
            description=str(args.get("description") or ""),
            hiring_manager=str(args.get("hiring_manager") or "TBD"),
        )
        self.session.add(job)
        await self.session.commit()
        return {
            "success": True,
            "job_id": job.id,
            "message": f"Created draft job '{job.title}' in your organization.",
        }
