"""LangGraph-powered multi-agent orchestrator for TalentFlow AI Copilot."""

from __future__ import annotations

import json
import time
from typing import Any, Dict, Optional, TypedDict

from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.action_execution_agent import run_action_execution_agent
from app.agents.analytics_agent import run_analytics_agent
from app.agents.candidate_matching_agent import run_candidate_matching_agent
from app.agents.interview_intelligence_agent import run_interview_intelligence_agent
from app.agents.llm_gateway import GeminiGateway
from app.agents.recruitment_intelligence_agent import run_recruitment_intelligence_agent
from app.agents.resume_intelligence_agent import run_resume_intelligence_agent
from app.agents.screening_agent import run_screening_agent
from app.services.copilot.context_manager import ContextManager
from app.services.copilot.conversation_service import ConversationService
from app.services.copilot.data_retrieval_service import DataRetrievalService
from app.services.copilot.intent_classifier import IntentResult, classify_intent
from app.services.copilot.response_validator import ResponseValidator
from app.services.copilot.tool_execution_service import ToolExecutionService

try:
    from langgraph.graph import END, START, StateGraph

    LANGGRAPH_AVAILABLE = True
except ImportError:
    LANGGRAPH_AVAILABLE = False


class OrchestratorState(TypedDict, total=False):
    query: str
    conversation_id: str
    org_id: str
    user_id: str
    role: str
    context_state: Dict[str, Any]
    attachment_name: Optional[str]
    attachment_text: Optional[str]
    intent_result: IntentResult
    agent_name: str
    payload: Dict[str, Any]
    provider_mode: str


class RecruitmentOrchestrator:
    """Routes each recruiter message through LangGraph to the right specialist agent."""

    def __init__(
        self,
        session: AsyncSession,
        *,
        org_id: str,
        user_id: str,
        role: str,
    ) -> None:
        self.session = session
        self.org_id = org_id
        self.user_id = user_id
        self.role = role
        self.retriever = DataRetrievalService(session, org_id)
        self.tools = ToolExecutionService(session, org_id, user_id, role)
        self.conversations = ConversationService(session, org_id, user_id)
        self.llm = GeminiGateway()

    async def handle_message(
        self,
        *,
        query: str,
        conversation_id: Optional[str] = None,
        attachment_name: Optional[str] = None,
        attachment_text: Optional[str] = None,
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        conv = await self.conversations.get_or_create_conversation(
            conversation_id, title_hint=query or (attachment_name or "New Conversation")
        )

        # Persist user message immediately
        user_label = query if not attachment_name else f"{query}\n[Attached: {attachment_name}]"
        await self.conversations.add_message(
            conversation_id=conv.id, role="user", content=user_label.strip()
        )

        init_state: OrchestratorState = {
            "query": query,
            "conversation_id": conv.id,
            "org_id": self.org_id,
            "user_id": self.user_id,
            "role": self.role,
            "context_state": dict(conv.context_state or {}),
            "attachment_name": attachment_name,
            "attachment_text": attachment_text,
            "provider_mode": self.llm.provider_mode,
        }

        if LANGGRAPH_AVAILABLE:
            graph = self._build_langgraph()
            final_state = await graph.ainvoke(init_state)
        else:
            s1 = await self._node_classify(init_state)
            s2 = await self._node_dispatch({**init_state, **s1})
            s3 = await self._node_validate({**init_state, **s1, **s2})
            final_state = {**init_state, **s1, **s2, **s3}

        payload = final_state["payload"]
        intent_res = final_state["intent_result"]
        agent_name = final_state["agent_name"]
        provider_mode = final_state["provider_mode"]

        # Persist updated multi-turn context
        ctx_updates = payload.pop("context_updates", {}) or {}
        if ctx_updates or intent_res.intent:
            merged_ctx = ContextManager.update(conv.context_state or {}, intent=intent_res.intent, **ctx_updates)
            await self.conversations.update_context(conv.id, merged_ctx)
        else:
            merged_ctx = conv.context_state or {}

        # Optional Gemini phrasing enhancement strictly grounded in DB payload
        if self.llm.is_live and payload.get("short_answer") and intent_res.intent not in {
            "task_execution",
            "interview_scheduling",
            "recruitment_communication",
        }:
            safe_context = json.dumps(
                {
                    "short_answer": payload.get("short_answer"),
                    "tables": payload.get("tables"),
                    "warnings": payload.get("warnings"),
                    "grounding_items": payload.get("grounding_items"),
                },
                default=str,
            )[:6000]
            polished = await self.llm.generate_grounded_text(
                system_instruction=(
                    "You are TalentFlow AI, an accurate recruitment specialist. "
                    "Rewrite ONLY a concise 1-3 sentence executive summary strictly using VERIFIED_RECRUITMENT_DATA. "
                    "Never invent names, scores, dates, or years of experience. Never use protected attributes."
                ),
                user_prompt=query,
                context_json=safe_context,
            )
            if polished:
                payload["short_answer"] = polished
                provider_mode = "gemini_live"
            else:
                provider_mode = "grounded_deterministic_fallback"
                if self.llm.last_error_message:
                    payload.setdefault("warnings", []).append(
                        f"Fallback used: {self.llm.last_error_message}"
                    )
        else:
            provider_mode = "grounded_deterministic_fallback" if not self.llm.is_live else provider_mode

        latency_ms = int((time.perf_counter() - started) * 1000)
        tool_calls = (
            [payload["pending_action"]["tool_name"]]
            if payload.get("pending_action")
            else []
        )

        # Persist assistant message
        assistant_msg = await self.conversations.add_message(
            conversation_id=conv.id,
            role="assistant",
            content=payload["short_answer"],
            structured_payload={**payload, "context_snapshot": merged_ctx},
            intent=intent_res.intent,
            agent_name=agent_name,
            provider_mode=provider_mode,
        )

        # Persist agent audit log
        await self.conversations.log_agent_execution(
            conversation_id=conv.id,
            agent_name=agent_name,
            intent=intent_res.intent,
            status="awaiting_approval" if payload.get("pending_action") else "completed",
            provider_mode=provider_mode,
            latency_ms=latency_ms,
            tool_calls=tool_calls,
        )

        return {
            "conversation_id": conv.id,
            "message_id": assistant_msg.id,
            "intent": intent_res.intent,
            "agent_name": agent_name,
            "provider_mode": provider_mode,
            "orchestrator": "langgraph" if LANGGRAPH_AVAILABLE else "sequential",
            "latency_ms": latency_ms,
            "context_state": merged_ctx,
            **payload,
        }

    def _build_langgraph(self) -> Any:
        builder = StateGraph(OrchestratorState)
        builder.add_node("classify_intent", self._node_classify)
        builder.add_node("dispatch_agent", self._node_dispatch)
        builder.add_node("validate_response", self._node_validate)
        builder.add_edge(START, "classify_intent")
        builder.add_edge("classify_intent", "dispatch_agent")
        builder.add_edge("dispatch_agent", "validate_response")
        builder.add_edge("validate_response", END)
        return builder.compile()

    async def _node_classify(self, state: OrchestratorState) -> Dict[str, Any]:
        intent_res = classify_intent(
            state["query"], has_attachment=bool(state.get("attachment_name"))
        )
        return {"intent_result": intent_res}

    async def _node_dispatch(self, state: OrchestratorState) -> Dict[str, Any]:
        intent_res = state["intent_result"]
        ctx = state["context_state"]
        q = state["query"]

        if intent_res.intent == "clarification_needed":
            return {
                "agent_name": "recruitment_orchestrator",
                "payload": {
                    "short_answer": (
                        "I'd be happy to help — could you clarify what you need? "
                        "For example, mention a job title, candidate name, skill filter, or recruitment metric."
                    ),
                    "warnings": [intent_res.reason or "Unclear request."],
                    "grounding_items": [],
                    "sources": [],
                    "candidate_cards": [],
                    "tables": [],
                    "recommendations": [
                        "Find the best candidates for Senior UI/UX Designer",
                        "How many candidates are currently waiting for interviews?",
                        "Why are candidates getting stuck in the recruitment process?",
                    ],
                    "context_updates": {},
                },
            }

        if intent_res.intent == "resume_analysis":
            res = await run_resume_intelligence_agent(
                query=q,
                intent=intent_res,
                retriever=self.retriever,
                context_state=ctx,
                attachment_name=state.get("attachment_name"),
                attachment_text=state.get("attachment_text"),
            )
            return {"agent_name": "resume_intelligence_agent", "payload": res}

        if intent_res.intent == "candidate_job_matching":
            res = await run_candidate_matching_agent(
                query=q, intent=intent_res, retriever=self.retriever, context_state=ctx
            )
            return {"agent_name": "candidate_matching_agent", "payload": res}

        if intent_res.intent == "screening_question_generation":
            res = await run_screening_agent(
                query=q, retriever=self.retriever, context_state=ctx
            )
            return {"agent_name": "screening_agent", "payload": res}

        if intent_res.intent == "interview_feedback_analysis":
            res = await run_interview_intelligence_agent(
                query=q, retriever=self.retriever, context_state=ctx
            )
            return {"agent_name": "interview_intelligence_agent", "payload": res}

        if intent_res.intent in {"recruitment_analytics", "pipeline_queries"}:
            res = await run_analytics_agent(query=q, retriever=self.retriever)
            return {"agent_name": "analytics_agent", "payload": res}

        if intent_res.intent in {
            "task_execution",
            "interview_scheduling",
            "recruitment_communication",
        }:
            res = await run_action_execution_agent(
                query=q,
                intent=intent_res,
                conversation_id=state["conversation_id"],
                retriever=self.retriever,
                tool_service=self.tools,
                context_state=ctx,
                role=state["role"],
            )
            return {"agent_name": "action_execution_agent", "payload": res}

        res = await run_recruitment_intelligence_agent(
            query=q, intent=intent_res, retriever=self.retriever, context_state=ctx
        )
        return {"agent_name": "recruitment_intelligence_agent", "payload": res}

    async def _node_validate(self, state: OrchestratorState) -> Dict[str, Any]:
        return {"payload": ResponseValidator.validate(state["payload"])}
