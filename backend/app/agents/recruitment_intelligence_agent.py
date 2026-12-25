"""Recruitment Intelligence Agent: candidate search, job requirements & guidance."""

from __future__ import annotations

from typing import Any, Dict, List

from app.services.copilot.context_manager import ContextManager
from app.services.copilot.data_retrieval_service import DataRetrievalService
from app.services.copilot.intent_classifier import IntentResult


async def run_recruitment_intelligence_agent(
    *,
    query: str,
    intent: IntentResult,
    retriever: DataRetrievalService,
    context_state: Dict[str, Any],
) -> Dict[str, Any]:
    if intent.intent == "job_requirement_analysis":
        job = await retriever.find_job_by_text(query)
        if not job:
            active_id = ContextManager.get_active_job_id(context_state)
            job = await retriever.get_job_by_id(active_id) if active_id else None
        if not job:
            jobs = await retriever.list_jobs(status="open")
            job = jobs[0] if jobs else None
        if not job:
            return {
                "short_answer": "No open job requisitions were found in your organization.",
                "warnings": ["Create a job requisition first to analyze requirements."],
                "grounding_items": [{"kind": "missing", "detail": "No jobs available in current organization."}],
                "sources": [],
                "candidate_cards": [],
                "tables": [],
                "recommendations": ["Create an open job requisition before running candidate matching."],
                "context_updates": {},
            }

        reqs = await retriever.get_job_requirements(job.id)
        return {
            "short_answer": f"{job.title} has {len(reqs)} structured rubric criteria ({len([r for r in reqs if r.category == 'required'])} required, {len([r for r in reqs if r.category == 'preferred'])} preferred).",
            "tables": [
                {
                    "title": f"Requirements — {job.title}",
                    "columns": ["Criterion", "Type", "Min Years", "Weight"],
                    "rows": [
                        [
                            r.skill_or_criteria,
                            r.category,
                            f"{r.min_years:g}+ yrs" if r.min_years else "Not specified",
                            f"{r.weight}%",
                        ]
                        for r in reqs
                    ],
                }
            ],
            "grounding_items": [
                {"kind": "verified", "detail": f"Retrieved {len(reqs)} rubric rows for {job.title} from database."}
            ],
            "sources": [{"label": f"Job: {job.title}", "type": "database", "href": "/jobs"}],
            "candidate_cards": [],
            "warnings": [] if reqs else ["This job has no structured requirements defined yet."],
            "recommendations": ["Ask me to find matching candidates for this role or generate screening questions."],
            "detailed_analysis": job.description,
            "context_updates": {"active_job_id": job.id, "active_job_title": job.title},
        }

    if intent.intent == "general_recruitment_guidance":
        return {
            "short_answer": (
                "Focus hiring evaluations on job-related competencies, structured rubrics, and verified evidence. "
                "Never use protected personal characteristics, keep AI recommendations advisory, and require human review before rejection."
            ),
            "recommendations": [
                "Use structured scorecards with blind feedback mode.",
                "Verify skill-specific tenure during screening rather than inferring from total career years.",
                "Ask me to inspect open jobs, candidate matches, or pipeline bottlenecks using live database records.",
            ],
            "grounding_items": [{"kind": "interpretation", "detail": "General fair-hiring guidance (not company-specific metrics)."}],
            "sources": [{"label": "TalentFlow Fairness Safeguards", "type": "policy"}],
            "candidate_cards": [],
            "tables": [],
            "warnings": [],
            "context_updates": {},
        }

    # Candidate search
    candidates = await retriever.list_candidates(
        skills=intent.skills or None,
        min_years=intent.min_years,
    )
    if not candidates:
        criteria = ", ".join(intent.skills) if intent.skills else "your criteria"
        yr_note = f" with {intent.min_years:g}+ years" if intent.min_years else ""
        return {
            "short_answer": f"No candidates in your organization matched {criteria}{yr_note}.",
            "warnings": ["Missing/unavailable match data — try broadening skill filters or uploading more resumes."],
            "grounding_items": [{"kind": "missing", "detail": f"0 authorized rows matched filters ({criteria}{yr_note})."}],
            "sources": [{"label": "Candidates Table", "type": "database", "href": "/candidates"}],
            "candidate_cards": [],
            "tables": [],
            "recommendations": ["Broaden required skills or lower the minimum experience threshold."],
            "context_updates": {},
        }

    cards: List[Dict[str, Any]] = [
        {
            "id": c.id,
            "name": c.full_name,
            "role": c.current_title,
            "company": c.current_company,
            "years_experience": c.years_experience,
            "skills": c.skills or [],
            "source": c.source,
            "href": "/candidates",
        }
        for c in candidates
    ]

    criteria_desc = []
    if intent.skills:
        criteria_desc.append(f"skills: {', '.join(intent.skills)}")
    if intent.min_years is not None:
        criteria_desc.append(f"overall experience >= {intent.min_years:g} yrs")
    desc_text = f" ({'; '.join(criteria_desc)})" if criteria_desc else ""

    return {
        "short_answer": f"Found {len(candidates)} authorized candidate(s) in your organization{desc_text}.",
        "candidate_cards": cards,
        "tables": [
            {
                "title": "Matching Candidate Records",
                "columns": ["Candidate", "Current Role", "Career Years", "Key Skills"],
                "rows": [
                    [
                        c.full_name,
                        c.current_title,
                        f"{c.years_experience:g} yrs" if c.years_experience is not None else "Unavailable",
                        ", ".join((c.skills or [])[:5]),
                    ]
                    for c in candidates
                ],
            }
        ],
        "grounding_items": [
            {"kind": "verified", "detail": f"Retrieved {len(candidates)} candidate record(s) scoped to your organization."}
        ],
        "sources": [{"label": "Candidates Database", "type": "database", "href": "/candidates"}],
        "warnings": (
            ["Experience filter checks total career years; verify skill-specific tenure during screening."]
            if intent.min_years is not None
            else []
        ),
        "recommendations": ["Ask me to compare these candidates against an open job or prepare screening questions."],
        "context_updates": {
            "active_candidate_ids": [c.id for c in candidates],
            "focused_candidate_id": candidates[0].id,
            "focused_candidate_name": candidates[0].full_name,
        },
    }
