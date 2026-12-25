"""Org- and user-owned conversation, message, agent log & feedback persistence."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.copilot.models import (
    AgentExecutionLog,
    CopilotConversation,
    CopilotFeedbackRecord,
    CopilotMessage,
)


class ConversationService:
    def __init__(self, session: AsyncSession, org_id: str, user_id: str) -> None:
        self.session = session
        self.org_id = org_id
        self.user_id = user_id

    async def get_or_create_conversation(
        self, conversation_id: Optional[str], title_hint: str
    ) -> CopilotConversation:
        if conversation_id:
            existing = await self.get_conversation(conversation_id)
            if existing:
                return existing

        clean_title = (title_hint.strip()[:60] or "New Conversation")
        conv = CopilotConversation(
            id=f"conv_{uuid.uuid4().hex[:12]}",
            org_id=self.org_id,
            user_id=self.user_id,
            title=clean_title,
            context_state={},
        )
        self.session.add(conv)
        await self.session.commit()
        await self.session.refresh(conv)
        return conv

    async def get_conversation(
        self, conversation_id: str
    ) -> Optional[CopilotConversation]:
        stmt = select(CopilotConversation).where(
            CopilotConversation.id == conversation_id,
            CopilotConversation.org_id == self.org_id,
            CopilotConversation.user_id == self.user_id,
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_conversations(self) -> List[CopilotConversation]:
        stmt = (
            select(CopilotConversation)
            .where(
                CopilotConversation.org_id == self.org_id,
                CopilotConversation.user_id == self.user_id,
            )
            .order_by(CopilotConversation.updated_at.desc())
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def get_messages(self, conversation_id: str) -> List[CopilotMessage]:
        stmt = (
            select(CopilotMessage)
            .where(
                CopilotMessage.org_id == self.org_id,
                CopilotMessage.conversation_id == conversation_id,
            )
            .order_by(CopilotMessage.created_at.asc())
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def add_message(
        self,
        *,
        conversation_id: str,
        role: str,
        content: str,
        structured_payload: Optional[Dict[str, Any]] = None,
        intent: Optional[str] = None,
        agent_name: Optional[str] = None,
        provider_mode: Optional[str] = None,
    ) -> CopilotMessage:
        msg = CopilotMessage(
            id=f"msg_{uuid.uuid4().hex[:12]}",
            org_id=self.org_id,
            conversation_id=conversation_id,
            role=role,
            content=content,
            structured_payload=structured_payload or {},
            intent=intent,
            agent_name=agent_name,
            provider_mode=provider_mode,
        )
        self.session.add(msg)
        conv = await self.get_conversation(conversation_id)
        if conv:
            conv.updated_at = datetime.now(timezone.utc)
        await self.session.commit()
        await self.session.refresh(msg)
        return msg

    async def update_context(
        self, conversation_id: str, context_state: Dict[str, Any]
    ) -> None:
        conv = await self.get_conversation(conversation_id)
        if not conv:
            return
        conv.context_state = context_state
        conv.updated_at = datetime.now(timezone.utc)
        await self.session.commit()

    async def delete_conversation(self, conversation_id: str) -> bool:
        conv = await self.get_conversation(conversation_id)
        if not conv:
            return False
        await self.session.delete(conv)
        await self.session.commit()
        return True

    async def record_feedback(
        self,
        *,
        conversation_id: str,
        message_id: str,
        rating: str,
        comment: Optional[str] = None,
    ) -> CopilotFeedbackRecord:
        rec = CopilotFeedbackRecord(
            id=f"fb_{uuid.uuid4().hex[:12]}",
            org_id=self.org_id,
            user_id=self.user_id,
            conversation_id=conversation_id,
            message_id=message_id,
            rating=rating,
            comment=comment,
        )
        self.session.add(rec)
        await self.session.commit()
        await self.session.refresh(rec)
        return rec

    async def log_agent_execution(
        self,
        *,
        conversation_id: Optional[str],
        agent_name: str,
        intent: str,
        status: str,
        provider_mode: str,
        latency_ms: int,
        tool_calls: Optional[List[str]] = None,
        error_message: Optional[str] = None,
    ) -> None:
        self.session.add(
            AgentExecutionLog(
                id=f"log_{uuid.uuid4().hex[:12]}",
                org_id=self.org_id,
                user_id=self.user_id,
                conversation_id=conversation_id,
                agent_name=agent_name,
                intent=intent,
                status=status,
                provider_mode=provider_mode,
                latency_ms=latency_ms,
                tool_calls=tool_calls or [],
                error_message=error_message,
            )
        )
        await self.session.commit()
