"""Screening Agent: generates job-specific questions and summarizes screening sessions."""

from __future__ import annotations

from typing import Any, Dict, List

from app.services.copilot.context_manager import ContextManager
from app.services.copilot.data_retrieval_service import DataRetrievalService


async def run_screening_agent(
    *,
    query: str,
    retriever: DataRetrievalService,
    context_state: Dict[str, Any],
) -> Dict[str, Any]:
    job = await retriever.find_job_by_text(query)
    if not job:
        active_job_id = ContextManager.get_active_job_id(context_state)
        job = await retriever.get_job_by_id(active_job_id) if active_job_id else None

    cand = await retriever.find_candidate_by_text(query)
    if not cand:
        cid = ContextManager.get_focused_candidate_id(context_state)
        cand = await retriever.get_candidate_by_id(cid) if cid else None

    # Check if recruiter is asking about existing screening responses
    if any(k in query.lower() for k in ("response", "summary", "session")):
        sessions = await retriever.get_screening_sessions(
            candidate_id=cand.id if cand else None,
            job_id=job.id if job else None,
        )
        if not sessions:
            return {
                "short_answer": "No completed screening sessions were found for that filter.",
                "warnings": ["Missing screening session data in your organization."],
                "grounding_items": [{"kind": "missing", "detail": "0 tf_screening_sessions matched."}],
                "sources": [{"label": "Screening Assistant", "type": "database", "href": "/screening"}],
                "candidate_cards": [],
                "tables": [],
                "recommendations": ["Send a screening questionnaire before requesting response summaries."],
                "context_updates": {},
            }
        sess = sessions[0]
        return {
            "short_answer": sess.summary or "Screening responses retrieved; recruiter review pending.",
            "tables": [
                {
                    "title": "Screening Responses",
                    "columns": ["Question", "Candidate Response"],
                    "rows": [[r.get("question", ""), r.get("answer", "")] for r in (sess.responses or [])],
                }
            ],
            "grounding_items": [{"kind": "verified", "detail": f"Retrieved screening session {sess.id} (status: {sess.status})."}],
            "sources": [{"label": f"Screening Session: {sess.id}", "type": "database", "href": "/screening"}],
            "candidate_cards": [],
            "warnings": ["Always verify depth of hands-on ownership during live interviews."],
            "recommendations": ["Advance, hold, or flag this candidate in Screening Assistant."],
            "context_updates": {"focused_candidate_id": sess.candidate_id, "active_job_id": sess.job_id},
        }

    # Generate job-specific screening questions grounded in rubric requirements
    if not job:
        jobs = await retriever.list_jobs(status="open")
        job = jobs[0] if jobs else None
    reqs = await retriever.get_job_requirements(job.id) if job else []

    questions: List[str] = []
    for r in reqs[:4]:
        if r.min_years:
            questions.append(
                f"How many hands-on years of {r.skill_or_criteria} experience do you have, and what was your most complex production deliverable?"
            )
        else:
            questions.append(
                f"Walk through a concrete project where you owned {r.skill_or_criteria}. What trade-offs did you make?"
            )
    if len(questions) < 5:
        questions.append(
            "What constraints or stakeholders did you collaborate with most closely on your recent flagship project?"
        )
    while len(questions) < 5:
        questions.append(
            "Which part of this role excites you most, and what areas would you expect to ramp up on first?"
        )

    return {
        "short_answer": (
            f"Prepared {len(questions)} job-specific screening questions"
            + (f" grounded in {job.title} requirements." if job else ".")
        ),
        "tables": [
            {
                "title": f"Screening Questions{f' — {job.title}' if job else ''}",
                "columns": ["#", "Question", "Grounded Criterion"],
                "rows": [
                    [
                        str(i + 1),
                        q,
                        reqs[i].skill_or_criteria if i < len(reqs) else "Role Fit & Clarity",
                    ]
                    for i, q in enumerate(questions[:5])
                ],
            }
        ],
        "grounding_items": [
            {"kind": "interpretation", "detail": "Questions generated from verified tf_job_requirements (free of protected-class topics)."}
        ],
        "sources": [{"label": f"Job Requirements: {job.title}" if job else "Screening Policy", "type": "database", "href": "/screening"}],
        "candidate_cards": [],
        "warnings": [],
        "recommendations": ["Review and tailor questions before sending to candidates."],
        "context_updates": {"active_job_id": job.id, "active_job_title": job.title} if job else {},
    }
