"""Candidate Matching Agent: ALWAYS reads deterministic backend match_evaluations."""

from __future__ import annotations

from typing import Any, Dict, List

from app.services.copilot.context_manager import ContextManager
from app.services.copilot.data_retrieval_service import DataRetrievalService
from app.services.copilot.intent_classifier import IntentResult


async def run_candidate_matching_agent(
    *,
    query: str,
    intent: IntentResult,
    retriever: DataRetrievalService,
    context_state: Dict[str, Any],
) -> Dict[str, Any]:
    job = await retriever.find_job_by_text(query)
    if not job:
        active_job_id = ContextManager.get_active_job_id(context_state)
        job = await retriever.get_job_by_id(active_job_id) if active_job_id else None
    if not job:
        return {
            "short_answer": "Please specify which job position you want to match candidates against.",
            "warnings": ["No job role was identified in your message or active conversation context."],
            "grounding_items": [{"kind": "missing", "detail": "Job reference required to fetch match_evaluations."}],
            "sources": [],
            "candidate_cards": [],
            "tables": [],
            "recommendations": ["Try: 'Find the best candidates for Senior UI/UX Designer'."],
            "context_updates": {},
        }

    bundle = await retriever.get_matches_for_job(job.id, limit=5)
    if not bundle:
        return {
            "short_answer": f"No match evaluations exist yet for {job.title}.",
            "warnings": ["Match scores are never invented by the AI — run the matching service first."],
            "grounding_items": [{"kind": "missing", "detail": f"0 tf_match_evaluations rows found for {job.title}."}],
            "sources": [{"label": f"Job: {job.title}", "type": "database", "href": "/ai-matching"}],
            "candidate_cards": [],
            "tables": [],
            "recommendations": ["Trigger candidate matching for this job once resumes are parsed."],
            "context_updates": {"active_job_id": job.id, "active_job_title": job.title},
        }

    q_l = query.lower()
    # Follow-up focus: "Which one has the strongest enterprise SaaS experience?"
    focused_entry = bundle[0]
    if intent.is_followup or "enterprise saas" in q_l or "strongest" in q_l:
        if "enterprise saas" in q_l:
            saas_matches = [
                b for b in bundle
                if any("enterprise saas" in str(s).lower() for s in (b["evaluation"].matched_skills or []))
                or ("enterprise saas" in (b["resume"].raw_text.lower() if b["resume"] else ""))
            ]
            if saas_matches:
                focused_entry = saas_matches[0]
                ev = focused_entry["evaluation"]
                cand = focused_entry["candidate"]
                return {
                    "short_answer": (
                        f"{cand.full_name} has the strongest verified Enterprise SaaS match for {job.title} "
                        f"with an existing evaluation score of {ev.overall_score:g}%."
                    ),
                    "candidate_cards": [
                        {
                            "id": cand.id,
                            "name": cand.full_name,
                            "role": cand.current_title,
                            "company": cand.current_company,
                            "match_score": ev.overall_score,
                            "matched_skills": ev.matched_skills or [],
                            "missing_skills": ev.missing_skills or [],
                            "unverified": ev.unverified_requirements or [],
                            "evidence": ev.evidence_quotes or [],
                            "explanation": ev.explanation,
                            "stage": focused_entry["application"].stage,
                            "href": "/candidates",
                        }
                    ],
                    "grounding_items": [
                        {"kind": "verified", "detail": f"Score {ev.overall_score:g}% read directly from tf_match_evaluations ({ev.evaluator_version})."},
                        {"kind": "verified", "detail": f"Resume evidence: {' '.join(ev.evidence_quotes or [])}"},
                    ],
                    "sources": [
                        {"label": f"Match Evaluation: {cand.full_name}", "type": "database", "href": "/ai-matching"},
                        {"label": focused_entry["resume"].file_name if focused_entry["resume"] else "Resume", "type": "resume"},
                    ],
                    "tables": [],
                    "warnings": list(ev.unverified_requirements or []),
                    "recommendations": [
                        f"Prepare tailored interview questions for {cand.full_name}.",
                        "Review portfolio depth before moving to final interview.",
                    ],
                    "context_updates": {
                        "active_job_id": job.id,
                        "active_job_title": job.title,
                        "active_candidate_ids": [b["candidate"].id for b in bundle],
                        "focused_candidate_id": cand.id,
                        "focused_candidate_name": cand.full_name,
                    },
                }

    cards: List[Dict[str, Any]] = []
    rows: List[List[str]] = []
    warnings: List[str] = []
    for item in bundle:
        cand = item["candidate"]
        ev = item["evaluation"]
        app = item["application"]
        cards.append(
            {
                "id": cand.id,
                "name": cand.full_name,
                "role": cand.current_title,
                "company": cand.current_company,
                "match_score": ev.overall_score,
                "matched_skills": ev.matched_skills or [],
                "missing_skills": ev.missing_skills or [],
                "unverified": ev.unverified_requirements or [],
                "evidence": ev.evidence_quotes or [],
                "explanation": ev.explanation,
                "stage": app.stage,
                "href": "/candidates",
            }
        )
        rows.append(
            [
                cand.full_name,
                f"{ev.overall_score:g}%",
                app.stage,
                ", ".join(ev.matched_skills or []) or "—",
                ", ".join(ev.missing_skills or []) or "None",
            ]
        )
        if ev.unverified_requirements:
            warnings.append(
                f"{cand.full_name}: unverified — {', '.join(ev.unverified_requirements)}."
            )

    top = bundle[0]["candidate"].full_name
    top_score = bundle[0]["evaluation"].overall_score
    return {
        "short_answer": (
            f"Found {len(bundle)} evaluated candidate(s) for {job.title}. "
            f"Top deterministic match: {top} ({top_score:g}% from matching service)."
        ),
        "candidate_cards": cards,
        "tables": [
            {
                "title": f"Match Evaluations — {job.title}",
                "columns": ["Candidate", "Score", "Stage", "Matched Skills", "Missing"],
                "rows": rows,
            }
        ],
        "grounding_items": [
            {"kind": "verified", "detail": "All match scores loaded verbatim from tf_match_evaluations (not generated by LLM)."},
            {"kind": "interpretation", "detail": "Recommendations are advisory and keep hiring decisions under human control."},
        ],
        "sources": [
            {"label": f"Match Evaluations: {job.title}", "type": "database", "href": "/ai-matching"},
            {"label": f"Job Rubric: {job.title}", "type": "database", "href": "/jobs"},
        ],
        "warnings": warnings,
        "recommendations": [
            f"Ask 'Which one has the strongest enterprise SaaS experience?' or 'Prepare interview questions for {top}'.",
            "Verify missing or unverified qualifications during recruiter screening.",
        ],
        "context_updates": {
            "active_job_id": job.id,
            "active_job_title": job.title,
            "active_candidate_ids": [b["candidate"].id for b in bundle],
            "focused_candidate_id": focused_entry["candidate"].id,
            "focused_candidate_name": focused_entry["candidate"].full_name,
        },
    }
