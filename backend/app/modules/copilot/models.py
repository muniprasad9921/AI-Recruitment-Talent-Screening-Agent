"""SQLAlchemy 2.0 relational schema for TalentFlow AI Copilot & Recruitment data.

Compatible with both PostgreSQL 16 (+ RLS) and local SQLite (for zero-Docker dev/tests).
Every tenant-owned entity carries an explicit indexed ``org_id``.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class CopilotBase(DeclarativeBase):
    """Declarative base shared by Copilot & recruitment relational tables."""


class Organization(CopilotBase):
    __tablename__ = "tf_organizations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), default="UTC")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Job(CopilotBase):
    __tablename__ = "tf_jobs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_organizations.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    department: Mapped[str] = mapped_column(String(100), default="General")
    location: Mapped[str] = mapped_column(String(120), default="Remote")
    employment_type: Mapped[str] = mapped_column(String(40), default="Full-time")
    salary_range: Mapped[str] = mapped_column(String(80), default="")
    status: Mapped[str] = mapped_column(String(32), default="open", index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    hiring_manager: Mapped[str] = mapped_column(String(120), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class JobRequirement(CopilotBase):
    __tablename__ = "tf_job_requirements"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    job_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_jobs.id", ondelete="CASCADE"), index=True
    )
    skill_or_criteria: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(40), default="required")  # required | preferred
    min_years: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    weight: Mapped[int] = mapped_column(Integer, default=10)


class Candidate(CopilotBase):
    __tablename__ = "tf_candidates"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_organizations.id", ondelete="CASCADE"), index=True
    )
    full_name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(200), nullable=False)
    location: Mapped[str] = mapped_column(String(120), default="")
    current_title: Mapped[str] = mapped_column(String(160), default="")
    current_company: Mapped[str] = mapped_column(String(160), default="")
    years_experience: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(64), default="Careers Page")
    skills: Mapped[list] = mapped_column(JSON, default=list)
    recruiter_notes: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Resume(CopilotBase):
    __tablename__ = "tf_resumes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    candidate_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_candidates.id", ondelete="CASCADE"), index=True
    )
    file_name: Mapped[str] = mapped_column(String(240), nullable=False)
    file_type: Mapped[str] = mapped_column(String(20), default="PDF")
    raw_text: Mapped[str] = mapped_column(Text, default="")
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ResumeExtraction(CopilotBase):
    __tablename__ = "tf_resume_extractions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    resume_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_resumes.id", ondelete="CASCADE"), index=True
    )
    candidate_id: Mapped[str] = mapped_column(String(64), index=True)
    summary: Mapped[str] = mapped_column(Text, default="")
    skills: Mapped[list] = mapped_column(JSON, default=list)
    experience_items: Mapped[list] = mapped_column(JSON, default=list)
    education: Mapped[list] = mapped_column(JSON, default=list)
    projects: Mapped[list] = mapped_column(JSON, default=list)
    missing_fields: Mapped[list] = mapped_column(JSON, default=list)
    evidence_spans: Mapped[list] = mapped_column(JSON, default=list)
    extracted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Application(CopilotBase):
    __tablename__ = "tf_applications"
    __table_args__ = (UniqueConstraint("org_id", "job_id", "candidate_id"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    job_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_jobs.id", ondelete="CASCADE"), index=True
    )
    candidate_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_candidates.id", ondelete="CASCADE"), index=True
    )
    stage: Mapped[str] = mapped_column(String(48), default="Applied", index=True)
    assigned_recruiter: Mapped[str] = mapped_column(String(120), default="")
    stage_entered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class MatchEvaluation(CopilotBase):
    """Deterministic backend match scores — Copilot NEVER invents or recalculates these."""

    __tablename__ = "tf_match_evaluations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    application_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_applications.id", ondelete="CASCADE"), index=True
    )
    job_id: Mapped[str] = mapped_column(String(64), index=True)
    candidate_id: Mapped[str] = mapped_column(String(64), index=True)
    overall_score: Mapped[float] = mapped_column(Float, nullable=False)
    semantic_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    lexical_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    matched_skills: Mapped[list] = mapped_column(JSON, default=list)
    missing_skills: Mapped[list] = mapped_column(JSON, default=list)
    unverified_requirements: Mapped[list] = mapped_column(JSON, default=list)
    evidence_quotes: Mapped[list] = mapped_column(JSON, default=list)
    explanation: Mapped[str] = mapped_column(Text, default="")
    evaluator_version: Mapped[str] = mapped_column(String(40), default="rubric-v1")
    evaluated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ScreeningSession(CopilotBase):
    __tablename__ = "tf_screening_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    application_id: Mapped[str] = mapped_column(String(64), index=True)
    job_id: Mapped[str] = mapped_column(String(64), index=True)
    candidate_id: Mapped[str] = mapped_column(String(64), index=True)
    status: Mapped[str] = mapped_column(String(40), default="pending_review")
    questions: Mapped[list] = mapped_column(JSON, default=list)
    responses: Mapped[list] = mapped_column(JSON, default=list)
    summary: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Interview(CopilotBase):
    __tablename__ = "tf_interviews"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    application_id: Mapped[str] = mapped_column(String(64), index=True)
    job_id: Mapped[str] = mapped_column(String(64), index=True)
    candidate_id: Mapped[str] = mapped_column(String(64), index=True)
    stage_label: Mapped[str] = mapped_column(String(80), default="Interview")
    scheduled_at: Mapped[str] = mapped_column(String(64), nullable=False)
    interviewer: Mapped[str] = mapped_column(String(120), nullable=False)
    format: Mapped[str] = mapped_column(String(32), default="Video")
    status: Mapped[str] = mapped_column(String(32), default="scheduled")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class InterviewFeedback(CopilotBase):
    __tablename__ = "tf_interview_feedback"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    interview_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_interviews.id", ondelete="CASCADE"), index=True
    )
    candidate_id: Mapped[str] = mapped_column(String(64), index=True)
    interviewer: Mapped[str] = mapped_column(String(120), nullable=False)
    recommendation: Mapped[str] = mapped_column(String(40), nullable=False)
    ratings: Mapped[dict] = mapped_column(JSON, default=dict)
    strengths: Mapped[str] = mapped_column(Text, default="")
    concerns: Mapped[str] = mapped_column(Text, default="")
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Communication(CopilotBase):
    __tablename__ = "tf_communications"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    candidate_id: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    direction: Mapped[str] = mapped_column(String(20), default="outbound")
    subject: Mapped[str] = mapped_column(String(240), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="draft")  # draft | sent | failed
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class AgentExecutionLog(CopilotBase):
    __tablename__ = "tf_agent_execution_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    conversation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    agent_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    intent: Mapped[str] = mapped_column(String(64), default="")
    status: Mapped[str] = mapped_column(String(32), default="completed")
    provider_mode: Mapped[str] = mapped_column(String(64), default="grounded_local")
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    tool_calls: Mapped[list] = mapped_column(JSON, default=list)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CopilotConversation(CopilotBase):
    __tablename__ = "tf_copilot_conversations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    title: Mapped[str] = mapped_column(String(200), default="New Conversation")
    context_state: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CopilotMessage(CopilotBase):
    __tablename__ = "tf_copilot_messages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    conversation_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tf_copilot_conversations.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # user | assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    structured_payload: Mapped[dict] = mapped_column(JSON, default=dict)
    intent: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    agent_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    provider_mode: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CopilotPendingAction(CopilotBase):
    __tablename__ = "tf_copilot_pending_actions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    conversation_id: Mapped[str] = mapped_column(String(64), index=True)
    tool_name: Mapped[str] = mapped_column(String(80), nullable=False)
    summary: Mapped[str] = mapped_column(String(240), nullable=False)
    arguments: Mapped[dict] = mapped_column(JSON, default=dict)
    idempotency_key: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="pending")  # pending | executed | cancelled | failed
    result_payload: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class CopilotFeedbackRecord(CopilotBase):
    __tablename__ = "tf_copilot_feedback"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=_uuid)
    org_id: Mapped[str] = mapped_column(String(64), index=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    conversation_id: Mapped[str] = mapped_column(String(64), index=True)
    message_id: Mapped[str] = mapped_column(String(64), index=True)
    rating: Mapped[str] = mapped_column(String(20), nullable=False)  # helpful | not_helpful
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

