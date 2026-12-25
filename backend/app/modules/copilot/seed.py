"""Idempotent seed data for local Copilot development and multi-tenant isolation tests.

Creates two strictly isolated organizations:
- ``org-acme`` (default development organization)
- ``org-rival`` (separate tenant used to prove cross-org isolation)
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.copilot.models import (
    Application,
    Candidate,
    Communication,
    Interview,
    InterviewFeedback,
    Job,
    JobRequirement,
    MatchEvaluation,
    Organization,
    Resume,
    ResumeExtraction,
    ScreeningSession,
)


async def seed_copilot_database(session: AsyncSession) -> None:
    existing = await session.scalar(select(func.count(Organization.id)))
    if existing and existing > 0:
        return

    now = datetime.now(timezone.utc)

    # Organizations
    acme = Organization(id="org-acme", name="Acme Talent Labs (Dev Seed)", slug="acme-labs", timezone="UTC")
    rival = Organization(id="org-rival", name="Rival Corp (Isolated Tenant)", slug="rival-corp", timezone="UTC")
    session.add_all([acme, rival])

    # Jobs (Acme)
    j_ux = Job(
        id="job-ux-1",
        org_id="org-acme",
        title="Senior UI/UX Designer",
        department="Design",
        location="Remote (US/EU)",
        employment_type="Full-time",
        salary_range="$140k – $170k",
        status="open",
        description="Lead enterprise SaaS UX workflows, design systems, and human-in-the-loop AI interfaces.",
        hiring_manager="Sophia Chen",
    )
    j_be = Job(
        id="job-be-1",
        org_id="org-acme",
        title="Senior Backend Engineer",
        department="Engineering",
        location="Remote",
        employment_type="Full-time",
        salary_range="$155k – $185k",
        status="open",
        description="Architect multi-tenant Python/FastAPI services, PostgreSQL RLS, and async task queues.",
        hiring_manager="Elena Vance",
    )
    j_ml = Job(
        id="job-ml-1",
        org_id="org-acme",
        title="Staff ML Platform Engineer",
        department="AI Platform",
        location="San Francisco, CA",
        employment_type="Full-time",
        salary_range="$195k – $235k",
        status="open",
        description="Own hybrid pgvector search, LLM evaluations, and production agent observability.",
        hiring_manager="Dr. Ravi Menon",
    )
    # Isolated Rival Org Job
    j_rival = Job(
        id="job-rival-1",
        org_id="org-rival",
        title="Chief Secret Architect",
        department="Executive",
        location="Hidden",
        status="open",
        description="Confidential tenant-isolated requisition that org-acme must NEVER see.",
        hiring_manager="Rival Owner",
    )
    session.add_all([j_ux, j_be, j_ml, j_rival])

    # Job Requirements
    session.add_all(
        [
            JobRequirement(org_id="org-acme", job_id="job-ux-1", skill_or_criteria="Figma", category="required", weight=25),
            JobRequirement(org_id="org-acme", job_id="job-ux-1", skill_or_criteria="Design Systems", category="required", weight=25),
            JobRequirement(org_id="org-acme", job_id="job-ux-1", skill_or_criteria="Enterprise SaaS", category="required", min_years=3, weight=25),
            JobRequirement(org_id="org-acme", job_id="job-ux-1", skill_or_criteria="Accessibility (WCAG)", category="preferred", weight=15),
            JobRequirement(org_id="org-acme", job_id="job-ux-1", skill_or_criteria="Prototyping", category="preferred", weight=10),
            JobRequirement(org_id="org-acme", job_id="job-be-1", skill_or_criteria="Python", category="required", min_years=5, weight=25),
            JobRequirement(org_id="org-acme", job_id="job-be-1", skill_or_criteria="FastAPI", category="required", weight=20),
            JobRequirement(org_id="org-acme", job_id="job-be-1", skill_or_criteria="PostgreSQL", category="required", min_years=4, weight=25),
            JobRequirement(org_id="org-acme", job_id="job-be-1", skill_or_criteria="Redis", category="required", weight=15),
            JobRequirement(org_id="org-acme", job_id="job-be-1", skill_or_criteria="React", category="preferred", min_years=3, weight=15),
            JobRequirement(org_id="org-acme", job_id="job-ml-1", skill_or_criteria="pgvector", category="required", weight=30),
            JobRequirement(org_id="org-acme", job_id="job-ml-1", skill_or_criteria="Python", category="required", weight=25),
            JobRequirement(org_id="org-acme", job_id="job-ml-1", skill_or_criteria="LLM Evaluation", category="required", weight=25),
            JobRequirement(org_id="org-acme", job_id="job-ml-1", skill_or_criteria="OpenTelemetry", category="preferred", weight=20),
        ]
    )

    # Candidates (Acme)
    c1 = Candidate(
        id="cand-marcus",
        org_id="org-acme",
        full_name="Marcus Bennett",
        email="marcus.bennett@example.com",
        location="Brooklyn, NY",
        current_title="Lead Product Designer",
        current_company="FlowGrid",
        years_experience=6.5,
        source="Careers Page",
        skills=["Figma", "Design Systems", "Enterprise SaaS", "Accessibility (WCAG)", "Prototyping", "User Research"],
        recruiter_notes=[{"author": "Daniel Ortiz", "text": "Portfolio demonstrates deep enterprise table UX.", "created_at": now.isoformat()}],
    )
    c2 = Candidate(
        id="cand-maya",
        org_id="org-acme",
        full_name="Maya Kulkarni",
        email="maya.k@example.com",
        location="Bengaluru, India",
        current_title="Senior Product Designer",
        current_company="MetricStack",
        years_experience=5.0,
        source="Referral",
        skills=["Figma", "Design Systems", "Enterprise SaaS", "User Research"],
        recruiter_notes=[],
    )
    c3 = Candidate(
        id="cand-liam",
        org_id="org-acme",
        full_name="Liam Brooks",
        email="liam.brooks@example.com",
        location="Austin, TX",
        current_title="UI Designer",
        current_company="PixelStudio",
        years_experience=3.0,
        source="Job Board",
        skills=["Figma", "Prototyping", "Visual Design"],
        recruiter_notes=[],
    )
    c4 = Candidate(
        id="cand-rahul",
        org_id="org-acme",
        full_name="Rahul Sharma",
        email="rahul.sharma@example.com",
        location="Hyderabad, India",
        current_title="Senior Full-Stack Engineer",
        current_company="FinCloud",
        years_experience=6.0,
        source="Referral",
        skills=["Python", "FastAPI", "PostgreSQL", "Redis", "React", "Docker"],
        recruiter_notes=[{"author": "Hannah Kim", "text": "Strong distributed API & React portfolio.", "created_at": now.isoformat()}],
    )
    c5 = Candidate(
        id="cand-priya",
        org_id="org-acme",
        full_name="Priya Nair",
        email="priya.nair@example.com",
        location="Austin, TX",
        current_title="Senior Backend Engineer",
        current_company="CloudLedger",
        years_experience=7.0,
        source="LinkedIn",
        skills=["Python", "FastAPI", "PostgreSQL", "Redis", "Celery", "Kubernetes"],
        recruiter_notes=[],
    )
    c6 = Candidate(
        id="cand-aisha",
        org_id="org-acme",
        full_name="Aisha Rahman",
        email="aisha.rahman@example.com",
        location="San Francisco, CA",
        current_title="Senior ML Engineer",
        current_company="VectorPulse",
        years_experience=8.0,
        source="LinkedIn",
        skills=["Python", "pgvector", "LLM Evaluation", "OpenTelemetry", "LangGraph"],
        recruiter_notes=[],
    )
    # Isolated Rival Org Candidate
    c_rival = Candidate(
        id="cand-rival-secret",
        org_id="org-rival",
        full_name="Zara Secret",
        email="zara@rival.example.com",
        location="Confidential",
        current_title="Hidden Candidate",
        current_company="Rival Corp",
        years_experience=10.0,
        source="Direct",
        skills=["Figma", "Python", "React"],
    )
    session.add_all([c1, c2, c3, c4, c5, c6, c_rival])

    # Resumes & Extractions
    res_data = [
        ("res-marcus", "cand-marcus", "Marcus_Bennett_UX.pdf",
         "Lead Product Designer at FlowGrid (2022–2026). Built B2B enterprise SaaS workflows across 14 squads. Owned WCAG AA Radix/Figma design system and interactive prototyping.",
         ["Figma", "Design Systems", "Enterprise SaaS", "Accessibility (WCAG)", "Prototyping"],
         [{"role": "Lead Product Designer", "company": "FlowGrid", "years": "2022–2026"}, {"role": "Product Designer", "company": "DataPulse", "years": "2020–2022"}],
         ["B.Des Interaction Design"], ["FlowGrid Enterprise Design System (140+ components)"], []),
        ("res-maya", "cand-maya", "Maya_Kulkarni_UX.pdf",
         "Senior Product Designer at MetricStack (2022–2026). Designed analytics dashboards for SaaS revenue teams and maintained a multi-brand Figma design system.",
         ["Figma", "Design Systems", "Enterprise SaaS", "User Research"],
         [{"role": "Senior Product Designer", "company": "MetricStack", "years": "2022–2026"}],
         ["M.Des Visual Communication"], ["MetricStack Analytics Redesign"], ["Accessibility (WCAG) depth not specified", "Interactive prototyping examples missing"]),
        ("res-liam", "cand-liam", "Liam_Brooks_UI.pdf",
         "UI Designer at PixelStudio (2023–2026). Focused on marketing websites, visual identity, and mobile app prototypes in Figma.",
         ["Figma", "Prototyping", "Visual Design"],
         [{"role": "UI Designer", "company": "PixelStudio", "years": "2023–2026"}],
         ["B.A. Graphic Design"], ["Consumer Fitness App UI"], ["Enterprise SaaS experience not listed", "Design systems ownership not verified"]),
        ("res-rahul", "cand-rahul", "Rahul_Sharma_SWE.pdf",
         "Senior Full-Stack Engineer at FinCloud (2021–2026). Built multi-tenant Python/FastAPI APIs with PostgreSQL and Redis. Contributed React dashboards in internal portal projects since 2024.",
         ["Python", "FastAPI", "PostgreSQL", "Redis", "React", "Docker"],
         [{"role": "Senior Full-Stack Engineer", "company": "FinCloud", "years": "2021–2026"}],
         ["B.Tech Computer Science"], ["FinCloud Tenant Billing API", "Admin Portal React Rewrite (2024–2026)"], ["Exact years of React-specific experience not explicitly stated beyond 2024 project"]),
        ("res-priya", "cand-priya", "Priya_Nair_BE.pdf",
         "Senior Backend Engineer at CloudLedger (2022–2026). Scaled FastAPI and PostgreSQL RLS to 18M req/day with Redis/Celery async queues.",
         ["Python", "FastAPI", "PostgreSQL", "Redis", "Celery", "Kubernetes"],
         [{"role": "Senior Backend Engineer", "company": "CloudLedger", "years": "2022–2026"}],
         ["M.S. Software Engineering"], ["Multi-tenant RLS Platform"], ["Frontend/React experience not listed"]),
        ("res-aisha", "cand-aisha", "Aisha_Rahman_ML.pdf",
         "Senior ML Engineer at VectorPulse (2021–2026). Built hybrid pgvector HNSW search, automated LLM evaluation suites, and OpenTelemetry tracing.",
         ["Python", "pgvector", "LLM Evaluation", "OpenTelemetry", "LangGraph"],
         [{"role": "Senior ML Engineer", "company": "VectorPulse", "years": "2021–2026"}],
         ["M.S. Machine Learning"], ["Hybrid pgvector Retrieval Engine"], []),
    ]
    for rid, cid, fname, text_val, skills, exp, edu, projs, missing in res_data:
        session.add(Resume(id=rid, org_id="org-acme", candidate_id=cid, file_name=fname, raw_text=text_val))
        session.add(
            ResumeExtraction(
                id=f"ext-{cid}",
                org_id="org-acme",
                resume_id=rid,
                candidate_id=cid,
                summary=text_val,
                skills=skills,
                experience_items=exp,
                education=edu,
                projects=projs,
                missing_fields=missing,
                evidence_spans=[{"source": fname, "quote": text_val[:140]}],
            )
        )

    # Applications
    apps = [
        ("app-marcus-ux", "org-acme", "job-ux-1", "cand-marcus", "Under Review", "Daniel Ortiz", now - timedelta(days=5)),
        ("app-maya-ux", "org-acme", "job-ux-1", "cand-maya", "Screening", "Daniel Ortiz", now - timedelta(days=9)),
        ("app-liam-ux", "org-acme", "job-ux-1", "cand-liam", "Applied", "Rachel Patel", now - timedelta(days=2)),
        ("app-rahul-be", "org-acme", "job-be-1", "cand-rahul", "Screening", "Hannah Kim", now - timedelta(days=11)),
        ("app-priya-be", "org-acme", "job-be-1", "cand-priya", "Interview", "Hannah Kim", now - timedelta(days=3)),
        ("app-aisha-ml", "org-acme", "job-ml-1", "cand-aisha", "Interview", "Hannah Kim", now - timedelta(days=4)),
        ("app-rival-1", "org-rival", "job-rival-1", "cand-rival-secret", "Interview", "Rival Owner", now - timedelta(days=1)),
    ]
    for aid, oid, jid, cid, stage, rec, entered in apps:
        session.add(Application(id=aid, org_id=oid, job_id=jid, candidate_id=cid, stage=stage, assigned_recruiter=rec, stage_entered_at=entered))

    # Deterministic Match Evaluations (NEVER fabricated by LLM)
    session.add_all(
        [
            MatchEvaluation(
                id="match-marcus-ux",
                org_id="org-acme",
                application_id="app-marcus-ux",
                job_id="job-ux-1",
                candidate_id="cand-marcus",
                overall_score=95.0,
                semantic_score=93.0,
                lexical_score=96.0,
                matched_skills=["Figma", "Design Systems", "Enterprise SaaS", "Accessibility (WCAG)", "Prototyping"],
                missing_skills=[],
                unverified_requirements=[],
                evidence_quotes=["\"Built B2B enterprise SaaS workflows across 14 squads.\"", "\"Owned WCAG AA Radix/Figma design system.\""],
                explanation="Strongest verified enterprise SaaS + design system alignment against all required and preferred job criteria.",
            ),
            MatchEvaluation(
                id="match-maya-ux",
                org_id="org-acme",
                application_id="app-maya-ux",
                job_id="job-ux-1",
                candidate_id="cand-maya",
                overall_score=84.0,
                semantic_score=85.0,
                lexical_score=82.0,
                matched_skills=["Figma", "Design Systems", "Enterprise SaaS"],
                missing_skills=["Accessibility (WCAG)"],
                unverified_requirements=["Interactive prototyping depth"],
                evidence_quotes=["\"Designed analytics dashboards for SaaS revenue teams.\""],
                explanation="Strong SaaS design foundation; WCAG accessibility and prototyping depth should be verified in screening.",
            ),
            MatchEvaluation(
                id="match-liam-ux",
                org_id="org-acme",
                application_id="app-liam-ux",
                job_id="job-ux-1",
                candidate_id="cand-liam",
                overall_score=58.0,
                semantic_score=60.0,
                lexical_score=55.0,
                matched_skills=["Figma", "Prototyping"],
                missing_skills=["Design Systems", "Enterprise SaaS"],
                unverified_requirements=["B2B product design ownership"],
                evidence_quotes=["\"Focused on marketing websites, visual identity, and mobile app prototypes.\""],
                explanation="Strong visual/prototyping craft, but lacks verified enterprise SaaS and design system ownership.",
            ),
            MatchEvaluation(
                id="match-rahul-be",
                org_id="org-acme",
                application_id="app-rahul-be",
                job_id="job-be-1",
                candidate_id="cand-rahul",
                overall_score=89.0,
                semantic_score=88.0,
                lexical_score=90.0,
                matched_skills=["Python", "FastAPI", "PostgreSQL", "Redis", "React"],
                missing_skills=[],
                unverified_requirements=["5+ years strictly in FastAPI; 3+ full years of React not established"],
                evidence_quotes=["\"Built multi-tenant Python/FastAPI APIs with PostgreSQL and Redis.\"", "\"Contributed React dashboards in internal portal projects since 2024.\""],
                explanation="High overlap across backend and React, though resume only documents React project work starting 2024.",
            ),
            MatchEvaluation(
                id="match-priya-be",
                org_id="org-acme",
                application_id="app-priya-be",
                job_id="job-be-1",
                candidate_id="cand-priya",
                overall_score=93.0,
                semantic_score=92.0,
                lexical_score=94.0,
                matched_skills=["Python", "FastAPI", "PostgreSQL", "Redis"],
                missing_skills=["React"],
                unverified_requirements=[],
                evidence_quotes=["\"Scaled FastAPI and PostgreSQL RLS to 18M req/day with Redis/Celery async queues.\""],
                explanation="Strongest backend infrastructure and multi-tenancy match; React is preferred and not listed.",
            ),
            MatchEvaluation(
                id="match-aisha-ml",
                org_id="org-acme",
                application_id="app-aisha-ml",
                job_id="job-ml-1",
                candidate_id="cand-aisha",
                overall_score=96.0,
                semantic_score=95.0,
                lexical_score=97.0,
                matched_skills=["pgvector", "Python", "LLM Evaluation", "OpenTelemetry"],
                missing_skills=[],
                unverified_requirements=[],
                evidence_quotes=["\"Built hybrid pgvector HNSW search, automated LLM evaluation suites, and OpenTelemetry tracing.\""],
                explanation="Exceptional match covering retrieval, evaluation, and observability requirements.",
            ),
        ]
    )

    # Screening Session
    session.add(
        ScreeningSession(
            id="scr-maya-ux",
            org_id="org-acme",
            application_id="app-maya-ux",
            job_id="job-ux-1",
            candidate_id="cand-maya",
            status="pending_review",
            questions=["Describe your experience building accessible B2B SaaS workflows."],
            responses=[{"question": "Accessible B2B SaaS workflows", "answer": "Partnered with frontend engineers on color contrast tokens and keyboard navigation on analytics filters."}],
            summary="Demonstrates solid SaaS UX collaboration; formal WCAG 2.1 AA audit ownership needs follow-up.",
        )
    )

    # Interviews & Feedback
    iv1 = Interview(
        id="iv-priya-1",
        org_id="org-acme",
        application_id="app-priya-be",
        job_id="job-be-1",
        candidate_id="cand-priya",
        stage_label="Technical Panel",
        scheduled_at=(now + timedelta(days=1)).strftime("%Y-%m-%d 10:00"),
        interviewer="Elena Vance",
        format="Video",
        status="scheduled",
    )
    iv2 = Interview(
        id="iv-aisha-1",
        org_id="org-acme",
        application_id="app-aisha-ml",
        job_id="job-ml-1",
        candidate_id="cand-aisha",
        stage_label="System Design",
        scheduled_at=(now - timedelta(days=1)).strftime("%Y-%m-%d 11:00"),
        interviewer="Dr. Ravi Menon",
        format="Video",
        status="completed",
    )
    session.add_all([iv1, iv2])
    session.add(
        InterviewFeedback(
            id="fb-aisha-1",
            org_id="org-acme",
            interview_id="iv-aisha-1",
            candidate_id="cand-aisha",
            interviewer="Dr. Ravi Menon",
            recommendation="Strong Yes",
            ratings={"architecture": 5, "evaluation_rigor": 5, "communication": 5},
            strengths="Deep hybrid pgvector HNSW tuning and disciplined offline eval design.",
            concerns="Probe cross-team roadmap prioritization during executive round.",
        )
    )

    # Communications
    session.add(
        Communication(
            id="comm-1",
            org_id="org-acme",
            candidate_id="cand-marcus",
            direction="outbound",
            subject="Next steps for Senior UI/UX Designer",
            body="Hi Marcus, thank you for applying to Acme Talent Labs...",
            status="draft",
        )
    )

    await session.commit()
