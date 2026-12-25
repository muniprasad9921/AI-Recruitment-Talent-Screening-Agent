"""Interview Intelligence Agent: tailored prep questions, briefs & feedback summaries."""

from __future__ import annotations

from typing import Any, Dict

from app.services.copilot.context_manager import ContextManager
from app.services.copilot.data_retrieval_service import DataRetrievalService


async def run_interview_intelligence_agent(
    *,
    query: str,
    retriever: DataRetrievalService,
    context_state: Dict[str, Any],
) -> Dict[str, Any]:
    cand = await retriever.find_candidate_by_text(query)
    if not cand:
        cid = ContextManager.get_focused_candidate_id(context_state)
        cand = await retriever.get_candidate_by_id(cid) if cid else None

    job = await retriever.find_job_by_text(query)
    if not job:
        jid = ContextManager.get_active_job_id(context_state)
        job = await retriever.get_job_by_id(jid) if jid else None

    # Feedback summary mode
    if "feedback" in query.lower() or "scorecard" in query.lower():
        data = await retriever.get_interviews_and_feedback(
            candidate_id=cand.id if cand else None
        )
        fb_list = data["feedback"]
        if not fb_list:
            return {
                "short_answer": "No submitted interview feedback records were found yet.",
                "warnings": ["Interview scorecards are missing — remind interviewers to submit feedback."],
                "grounding_items": [{"kind": "missing", "detail": "0 tf_interview_feedback rows found."}],
                "sources": [{"label": "Interviews", "type": "database", "href": "/interviews"}],
                "candidate_cards": [],
                "tables": [],
                "recommendations": ["Send a feedback reminder to assigned panelists."],
                "context_updates": {},
            }
        return {
            "short_answer": f"Found {len(fb_list)} submitted scorecard(s). Latest recommendation: {fb_list[0].recommendation} by {fb_list[0].interviewer}.",
            "tables": [
                {
                    "title": "Submitted Interview Feedback",
                    "columns": ["Interviewer", "Recommendation", "Strengths", "Follow-up Concerns"],
                    "rows": [
                        [f.interviewer, f.recommendation, f.strengths, f.concerns or "None noted"]
                        for f in fb_list
                    ],
                }
            ],
            "grounding_items": [{"kind": "verified", "detail": "Loaded directly from tf_interview_feedback."}],
            "sources": [{"label": "Interview Feedback Table", "type": "database", "href": "/interviews"}],
            "candidate_cards": [],
            "warnings": [],
            "recommendations": ["Ensure all panel scorecards are submitted before making a final offer decision."],
            "context_updates": {"focused_candidate_id": fb_list[0].candidate_id},
        }

    # Interview prep plan / questions mode
    reqs = await retriever.get_job_requirements(job.id) if job else []
    res_bundle = await retriever.get_resume_bundle(cand.id) if cand else {"extraction": None, "resume": None}
    ext = res_bundle["extraction"]

    rows = []
    if job and reqs:
        for r in reqs[:3]:
            rows.append(
                [
                    "Technical / Craft",
                    f"Dive deep into your experience with {r.skill_or_criteria}: describe a tough trade-off and measurable result.",
                    r.skill_or_criteria,
                ]
            )
    if ext and ext.projects:
        rows.append(
            [
                "Experience Deep Dive",
                f"Walk us through '{ext.projects[0]}' — what did you personally own vs. delegate?",
                "Resume Project Evidence",
            ]
        )
    if ext and ext.missing_fields:
        rows.append(
            [
                "Verification Gap",
                f"Can you clarify details regarding: {ext.missing_fields[0]}?",
                "Unverified Requirement",
            ]
        )
    if not rows:
        rows = [
            ["Problem Solving", "Describe a complex ambiguity you resolved across multiple stakeholders.", "Role Alignment"],
            ["Technical Depth", "Walk through an architecture or design decision you would revisit today.", "Execution Quality"],
        ]

    subject = cand.full_name if cand else (job.title if job else "this role")
    return {
        "short_answer": (
            f"Prepared a tailored interview plan with {len(rows)} question(s) for {subject}"
            + (f" aligned to {job.title}." if job and cand else ".")
        ),
        "tables": [
            {
                "title": f"Interview Plan — {subject}",
                "columns": ["Focus", "Suggested Question", "Evaluation Anchor"],
                "rows": rows,
            }
        ],
        "grounding_items": [
            {"kind": "verified" if (cand or job) else "interpretation", "detail": "Questions anchored to stored job rubric and resume evidence."}
        ],
        "sources": [
            *([{"label": f"Candidate: {cand.full_name}", "type": "database", "href": "/candidates"}] if cand else []),
            *([{"label": f"Job: {job.title}", "type": "database", "href": "/jobs"}] if job else []),
        ],
        "candidate_cards": [],
        "warnings": list(ext.missing_fields) if ext and ext.missing_fields else [],
        "recommendations": ["Score each criterion consistently on a 1–5 structured rubric in blind-feedback mode."],
        "context_updates": {
            **({"focused_candidate_id": cand.id, "focused_candidate_name": cand.full_name} if cand else {}),
            **({"active_job_id": job.id, "active_job_title": job.title} if job else {}),
        },
    }
