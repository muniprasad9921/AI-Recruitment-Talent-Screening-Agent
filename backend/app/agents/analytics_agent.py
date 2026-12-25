"""Recruitment Analytics Agent: deterministic SQL aggregations & bottleneck diagnostics."""

from __future__ import annotations

from typing import Any, Dict

from app.services.copilot.data_retrieval_service import DataRetrievalService


async def run_analytics_agent(
    *,
    query: str,
    retriever: DataRetrievalService,
) -> Dict[str, Any]:
    q_l = query.lower()
    stats = await retriever.get_pipeline_analytics()
    jobs = await retriever.list_jobs()

    # Specific: waiting for interviews
    if "waiting for interview" in q_l or "interview stage" in q_l:
        items = stats["waiting_for_interview"]
        return {
            "short_answer": (
                f"There are currently {len(items)} candidate(s) in the Interview stage "
                f"(retrieved {stats['retrieved_at'][:19]} UTC)."
            ),
            "tables": [
                {
                    "title": "Candidates in Interview Stage",
                    "columns": ["Candidate", "Job", "Days in Stage"],
                    "rows": [[i["name"], i["job"], str(i["days_in_stage"])] for i in items],
                }
            ]
            if items
            else [],
            "grounding_items": [
                {"kind": "verified", "detail": f"Exact database count across authorized applications: {len(items)}."}
            ],
            "sources": [{"label": "Applications Pipeline DB", "type": "database", "href": "/analytics"}],
            "candidate_cards": [],
            "warnings": [],
            "recommendations": ["Confirm panel availability to keep interview SLA under 5 days."],
            "context_updates": {},
        }

    # Specific: active jobs summary
    if "active jobs" in q_l:
        open_jobs = [j for j in jobs if j.status == "open"]
        return {
            "short_answer": f"Your organization currently has {len(open_jobs)} active open job requisition(s).",
            "tables": [
                {
                    "title": "Active Job Requisitions",
                    "columns": ["Job Title", "Department", "Location", "Hiring Manager"],
                    "rows": [[j.title, j.department, j.location, j.hiring_manager] for j in open_jobs],
                }
            ],
            "grounding_items": [
                {"kind": "verified", "detail": f"Exact count from tf_jobs for your organization: {len(open_jobs)} open."}
            ],
            "sources": [{"label": "Jobs Table", "type": "database", "href": "/jobs"}],
            "candidate_cards": [],
            "warnings": [],
            "recommendations": ["Review jobs with candidates stuck in Screening > 5 days."],
            "context_updates": {},
        }

    # Specific: stuck in screening / bottlenecks / funnel
    stuck = stats["stuck_in_screening_by_job"]
    stage_rows = [
        [stage, str(count), f"{stats['avg_days_by_stage'].get(stage, 0)} days"]
        for stage, count in stats["stage_counts"].items()
    ]
    bottleneck_stage = max(
        stats["avg_days_by_stage"].items(),
        key=lambda kv: kv[1],
        default=("None", 0),
    )

    stuck_text = (
        f" Highest average dwell time is in {bottleneck_stage[0]} ({bottleneck_stage[1]} days)."
        if bottleneck_stage[0] != "None"
        else ""
    )
    if stuck:
        top_stuck_job = max(stuck.items(), key=lambda kv: kv[1])
        stuck_text += f" Most stuck in Screening (5+ days): {top_stuck_job[0]} ({top_stuck_job[1]})."

    return {
        "short_answer": (
            f"Pipeline contains {stats['total_applications']} active application(s) across "
            f"{stats['active_jobs_count']} open job(s).{stuck_text}"
        ),
        "tables": [
            {
                "title": "Pipeline Breakdown & Dwell Time",
                "columns": ["Stage", "Applications", "Avg Time in Stage"],
                "rows": stage_rows,
            }
        ],
        "grounding_items": [
            {"kind": "verified", "detail": f"Deterministic SQL aggregation computed at {stats['retrieved_at'][:19]} UTC."}
        ],
        "sources": [{"label": "Recruitment Pipeline Analytics", "type": "database", "href": "/analytics"}],
        "candidate_cards": [],
        "warnings": (
            ["Stuck threshold uses 5+ days in Screening based on tf_applications.stage_entered_at."]
            if stuck
            else []
        ),
        "recommendations": [
            "Prioritize screening reviews for roles with dwell times above 5 days.",
            "Ask 'Show me candidates waiting for review' to triage pending items.",
        ],
        "context_updates": {},
    }
