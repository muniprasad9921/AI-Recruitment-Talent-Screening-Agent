"""Conversation context state manager enabling multi-turn follow-up resolution."""

from __future__ import annotations

from typing import Any, Dict, List, Optional


class ContextManager:
    """Reads and merges active conversation entities (job, candidates, last intent)."""

    @staticmethod
    def get_active_job_id(state: Dict[str, Any]) -> Optional[str]:
        val = state.get("active_job_id")
        return str(val) if val else None

    @staticmethod
    def get_active_candidate_ids(state: Dict[str, Any]) -> List[str]:
        raw = state.get("active_candidate_ids") or []
        return [str(x) for x in raw]

    @staticmethod
    def get_focused_candidate_id(state: Dict[str, Any]) -> Optional[str]:
        val = state.get("focused_candidate_id")
        if val:
            return str(val)
        ids = ContextManager.get_active_candidate_ids(state)
        return ids[0] if ids else None

    @staticmethod
    def update(
        current: Dict[str, Any],
        *,
        intent: str,
        active_job_id: Optional[str] = None,
        active_job_title: Optional[str] = None,
        active_candidate_ids: Optional[List[str]] = None,
        focused_candidate_id: Optional[str] = None,
        focused_candidate_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        merged = dict(current or {})
        merged["last_intent"] = intent
        if active_job_id is not None:
            merged["active_job_id"] = active_job_id
        if active_job_title is not None:
            merged["active_job_title"] = active_job_title
        if active_candidate_ids is not None:
            merged["active_candidate_ids"] = active_candidate_ids
        if focused_candidate_id is not None:
            merged["focused_candidate_id"] = focused_candidate_id
        if focused_candidate_name is not None:
            merged["focused_candidate_name"] = focused_candidate_name
        return merged
