"""Intent classification across all 12 recruitment copilot intents."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import List, Optional

INTENTS = (
    "candidate_search",
    "resume_analysis",
    "job_requirement_analysis",
    "candidate_job_matching",
    "pipeline_queries",
    "interview_scheduling",
    "interview_feedback_analysis",
    "recruitment_analytics",
    "screening_question_generation",
    "recruitment_communication",
    "task_execution",
    "general_recruitment_guidance",
    "clarification_needed",
)


@dataclass
class IntentResult:
    intent: str
    skills: List[str] = field(default_factory=list)
    min_years: Optional[float] = None
    target_stage: Optional[str] = None
    is_followup: bool = False
    reason: str = ""


KNOWN_SKILLS = [
    "python",
    "fastapi",
    "postgresql",
    "redis",
    "react",
    "celery",
    "kubernetes",
    "docker",
    "figma",
    "design systems",
    "enterprise saas",
    "accessibility",
    "wcag",
    "prototyping",
    "user research",
    "pgvector",
    "langgraph",
    "llm evaluation",
    "opentelemetry",
]

STAGE_MAP = {
    "applied": "Applied",
    "under review": "Under Review",
    "review": "Under Review",
    "screening": "Screening",
    "interview": "Interview",
    "offer": "Offer",
    "hired": "Hired",
}


def classify_intent(query: str, has_attachment: bool = False) -> IntentResult:
    q = query.strip().lower()
    if len(q) < 4 and not has_attachment:
        return IntentResult(intent="clarification_needed", reason="Query too brief to determine intent.")

    # Extract skills mentioned
    skills = [s for s in KNOWN_SKILLS if s in q]

    # Extract min years e.g. "more than 3 years", "5+ years"
    min_years: Optional[float] = None
    years_match = re.search(r"(?:more than|at least|over)?\s*(\d+(?:\.\d+)?)\+?\s*years?", q)
    if years_match:
        min_years = float(years_match.group(1))

    # Extract target stage
    target_stage: Optional[str] = None
    for key, val in STAGE_MAP.items():
        if key in q:
            target_stage = val
            break

    is_followup = any(
        phrase in q
        for phrase in (
            "which one",
            "that candidate",
            "this candidate",
            "this job",
            "for them",
            "for him",
            "for her",
            "those candidates",
            "the top one",
            "the first one",
        )
    )

    if has_attachment and any(k in q for k in ("job", "jd", "requirement")):
        return IntentResult(intent="job_requirement_analysis", skills=skills, min_years=min_years, is_followup=is_followup)
    if has_attachment or any(k in q for k in ("analyse this resume", "analyze this resume", "summarize resume", "summarise resume", "resume evidence", "resume shows", "years of react")):
        return IntentResult(intent="resume_analysis", skills=skills, min_years=min_years, is_followup=is_followup)

    # Task / action execution (move stage, add note, create job)
    if any(k in q for k in ("move ", "add a recruiter note", "add note", "create a job", "create job", "put ", "advance ")):
        if target_stage or "note" in q or "job" in q:
            return IntentResult(intent="task_execution", skills=skills, target_stage=target_stage, is_followup=is_followup)

    # Interview scheduling
    if any(k in q for k in ("schedule an interview", "schedule interview", "book interview", "book a slot", "set up an interview")):
        return IntentResult(intent="interview_scheduling", skills=skills, is_followup=is_followup)

    # Recruitment communication / email drafting
    if any(k in q for k in ("email", "invitation", "outreach", "draft a message", "send a message", "follow-up email")):
        return IntentResult(intent="recruitment_communication", skills=skills, is_followup=is_followup)

    # Screening questions
    if any(k in q for k in ("screening question", "screen question", "create five screening", "screening summary", "screening response")):
        return IntentResult(intent="screening_question_generation", skills=skills, is_followup=is_followup)

    # Interview feedback / prep
    if any(k in q for k in ("interview question", "interview plan", "interview brief", "interview feedback", "summarise feedback", "summarize feedback", "scorecard")):
        return IntentResult(intent="interview_feedback_analysis", skills=skills, is_followup=is_followup)

    # Analytics & bottlenecks
    if any(k in q for k in ("how many", "funnel", "bottleneck", "stuck", "analytics", "time to hire", "active jobs summary", "summary of our active jobs", "waiting for interview", "waiting for review")):
        return IntentResult(intent="recruitment_analytics", skills=skills, target_stage=target_stage, is_followup=is_followup)

    # Pipeline queries
    if any(k in q for k in ("pipeline", "pending review", "candidates waiting")):
        return IntentResult(intent="pipeline_queries", skills=skills, target_stage=target_stage, is_followup=is_followup)

    # Job matching (strongest, best candidates, candidates for <role>, match, compare, follow-up on list)
    if any(
        k in q
        for k in (
            "best candidate",
            "top ",
            "match",
            "strongest",
            "compare",
            "fit for",
            "which one has",
            "candidates for ",
            "position",
        )
    ):
        return IntentResult(intent="candidate_job_matching", skills=skills, min_years=min_years, is_followup=is_followup)

    # Job requirements
    if any(k in q for k in ("job requirement", "requirements for", "rubric for")):
        return IntentResult(intent="job_requirement_analysis", skills=skills, min_years=min_years, is_followup=is_followup)

    # Candidate search
    if any(k in q for k in ("find candidate", "search candidate", "show me candidate", "who has", "candidates with", "list candidate")):
        return IntentResult(intent="candidate_search", skills=skills, min_years=min_years, target_stage=target_stage, is_followup=is_followup)

    # Guidance vs unclear
    if any(k in q for k in ("how should", "best practice", "bias", "fairness", "guide", "rubric", "help me understand", "what can you")):
        return IntentResult(intent="general_recruitment_guidance", skills=skills, is_followup=is_followup)

    # Follow-up about previously discussed candidate/job
    if is_followup:
        return IntentResult(intent="candidate_job_matching", skills=skills, min_years=min_years, is_followup=True)

    return IntentResult(
        intent="clarification_needed",
        skills=skills,
        min_years=min_years,
        reason="Intent is ambiguous; ask recruiter to clarify role, candidate, or desired action.",
    )
