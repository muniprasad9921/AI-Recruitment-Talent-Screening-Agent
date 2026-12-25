"""Strictly org-scoped database retrieval service across all recruitment modules."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.copilot.models import (
    AgentExecutionLog,
    Application,
    Candidate,
    Communication,
    Interview,
    InterviewFeedback,
    Job,
    JobRequirement,
    MatchEvaluation,
    Resume,
    ResumeExtraction,
    ScreeningSession,
)


class DataRetrievalService:
    """All queries explicitly enforce ``org_id`` filtering — never arbitrary SQL."""

    def __init__(self, session: AsyncSession, org_id: str) -> None:
        self.session = session
        self.org_id = org_id

    async def list_jobs(self, status: Optional[str] = None) -> List[Job]:
        stmt = select(Job).where(Job.org_id == self.org_id)
        if status:
            stmt = stmt.where(Job.status == status)
        result = await self.session.execute(stmt.order_by(Job.created_at.desc()))
        return list(result.scalars().all())

    async def find_job_by_text(self, query: str) -> Optional[Job]:
        q = query.lower()
        jobs = await self.list_jobs()
        best: Optional[Job] = None
        best_score = 0
        for job in jobs:
            title_l = job.title.lower()
            if title_l in q:
                return job
            tokens = [t for t in title_l.replace("/", " ").split() if len(t) > 2]
            score = sum(1 for t in tokens if t in q)
            # Helpful synonyms
            if "ux" in q and ("ui/ux" in title_l or "designer" in title_l):
                score += 2
            if "product designer" in q and "designer" in title_l:
                score += 2
            if "backend" in q and "backend" in title_l:
                score += 2
            if "ml" in q and "ml" in title_l:
                score += 2
            if score > best_score:
                best_score = score
                best = job
        return best if best_score > 0 else None

    async def get_job_by_id(self, job_id: str) -> Optional[Job]:
        stmt = select(Job).where(Job.org_id == self.org_id, Job.id == job_id)
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_job_requirements(self, job_id: str) -> List[JobRequirement]:
        stmt = (
            select(JobRequirement)
            .where(JobRequirement.org_id == self.org_id, JobRequirement.job_id == job_id)
            .order_by(JobRequirement.weight.desc())
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def list_candidates(
        self,
        *,
        skills: Optional[List[str]] = None,
        min_years: Optional[float] = None,
        candidate_ids: Optional[List[str]] = None,
        limit: int = 25,
    ) -> List[Candidate]:
        stmt = select(Candidate).where(Candidate.org_id == self.org_id)
        if candidate_ids:
            stmt = stmt.where(Candidate.id.in_(candidate_ids))
        rows = list((await self.session.execute(stmt.limit(limit * 3))).scalars().all())

        filtered: List[Candidate] = []
        req_skills = [s.lower() for s in (skills or [])]
        for cand in rows:
            cand_skills = [str(s).lower() for s in (cand.skills or [])]
            if req_skills and not all(
                any(rs in cs or cs in rs for cs in cand_skills) for rs in req_skills
            ):
                continue
            if min_years is not None and cand.years_experience is not None:
                if cand.years_experience < min_years:
                    continue
            filtered.append(cand)
            if len(filtered) >= limit:
                break
        return filtered

    async def find_candidate_by_text(self, query: str) -> Optional[Candidate]:
        q = query.lower()
        cands = await self.list_candidates(limit=50)
        for cand in cands:
            name_l = cand.full_name.lower()
            first = name_l.split()[0]
            if name_l in q or f" {first} " in f" {q} " or q.startswith(f"{first} "):
                return cand
        return None

    async def get_candidate_by_id(self, candidate_id: str) -> Optional[Candidate]:
        stmt = select(Candidate).where(
            Candidate.org_id == self.org_id, Candidate.id == candidate_id
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_resume_bundle(self, candidate_id: str) -> Dict[str, Any]:
        res_stmt = (
            select(Resume)
            .where(Resume.org_id == self.org_id, Resume.candidate_id == candidate_id)
            .order_by(Resume.uploaded_at.desc())
        )
        resume = (await self.session.execute(res_stmt)).scalars().first()
        ext_stmt = (
            select(ResumeExtraction)
            .where(
                ResumeExtraction.org_id == self.org_id,
                ResumeExtraction.candidate_id == candidate_id,
            )
            .order_by(ResumeExtraction.extracted_at.desc())
        )
        extraction = (await self.session.execute(ext_stmt)).scalars().first()
        return {"resume": resume, "extraction": extraction}

    async def get_matches_for_job(self, job_id: str, limit: int = 10) -> List[Dict[str, Any]]:
        stmt = (
            select(MatchEvaluation, Candidate, Application)
            .join(Candidate, Candidate.id == MatchEvaluation.candidate_id)
            .join(Application, Application.id == MatchEvaluation.application_id)
            .where(
                MatchEvaluation.org_id == self.org_id,
                Candidate.org_id == self.org_id,
                Application.org_id == self.org_id,
                MatchEvaluation.job_id == job_id,
            )
            .order_by(MatchEvaluation.overall_score.desc())
            .limit(limit)
        )
        rows = (await self.session.execute(stmt)).all()
        bundle: List[Dict[str, Any]] = []
        for evaluation, cand, app in rows:
            res_bundle = await self.get_resume_bundle(cand.id)
            bundle.append(
                {
                    "evaluation": evaluation,
                    "candidate": cand,
                    "application": app,
                    "resume": res_bundle["resume"],
                    "extraction": res_bundle["extraction"],
                }
            )
        return bundle

    async def get_pipeline_analytics(self) -> Dict[str, Any]:
        apps = list(
            (
                await self.session.execute(
                    select(Application).where(Application.org_id == self.org_id)
                )
            )
            .scalars()
            .all()
        )
        jobs = await self.list_jobs()
        job_map = {j.id: j.title for j in jobs}
        now = datetime.now(timezone.utc)

        stage_counts: Dict[str, int] = {}
        stage_days_sum: Dict[str, float] = {}
        stuck_by_job: Dict[str, int] = {}
        waiting_interview: List[Dict[str, Any]] = []
        pending_review: List[Dict[str, Any]] = []

        for app in apps:
            stage_counts[app.stage] = stage_counts.get(app.stage, 0) + 1
            entered = app.stage_entered_at
            if entered.tzinfo is None:
                entered = entered.replace(tzinfo=timezone.utc)
            days_in_stage = max((now - entered).total_seconds() / 86400.0, 0.0)
            stage_days_sum[app.stage] = stage_days_sum.get(app.stage, 0.0) + days_in_stage

            if app.stage == "Screening" and days_in_stage >= 5:
                title = job_map.get(app.job_id, app.job_id)
                stuck_by_job[title] = stuck_by_job.get(title, 0) + 1

            cand = await self.get_candidate_by_id(app.candidate_id)
            if app.stage == "Interview" and cand:
                waiting_interview.append(
                    {
                        "candidate_id": cand.id,
                        "name": cand.full_name,
                        "job": job_map.get(app.job_id, ""),
                        "days_in_stage": round(days_in_stage, 1),
                    }
                )
            if app.stage in {"Applied", "Under Review"} and cand:
                pending_review.append(
                    {
                        "candidate_id": cand.id,
                        "name": cand.full_name,
                        "job": job_map.get(app.job_id, ""),
                        "stage": app.stage,
                        "days_in_stage": round(days_in_stage, 1),
                    }
                )

        avg_days_by_stage = {
            st: round(stage_days_sum[st] / stage_counts[st], 1)
            for st in stage_counts
        }

        return {
            "total_applications": len(apps),
            "active_jobs_count": len([j for j in jobs if j.status == "open"]),
            "stage_counts": stage_counts,
            "avg_days_by_stage": avg_days_by_stage,
            "stuck_in_screening_by_job": stuck_by_job,
            "waiting_for_interview": waiting_interview,
            "pending_review": pending_review,
            "retrieved_at": now.isoformat(),
        }

    async def get_screening_sessions(
        self, candidate_id: Optional[str] = None, job_id: Optional[str] = None
    ) -> List[ScreeningSession]:
        stmt = select(ScreeningSession).where(ScreeningSession.org_id == self.org_id)
        if candidate_id:
            stmt = stmt.where(ScreeningSession.candidate_id == candidate_id)
        if job_id:
            stmt = stmt.where(ScreeningSession.job_id == job_id)
        return list((await self.session.execute(stmt)).scalars().all())

    async def get_interviews_and_feedback(
        self, candidate_id: Optional[str] = None
    ) -> Dict[str, Any]:
        iv_stmt = select(Interview).where(Interview.org_id == self.org_id)
        fb_stmt = select(InterviewFeedback).where(InterviewFeedback.org_id == self.org_id)
        if candidate_id:
            iv_stmt = iv_stmt.where(Interview.candidate_id == candidate_id)
            fb_stmt = fb_stmt.where(InterviewFeedback.candidate_id == candidate_id)
        interviews = list((await self.session.execute(iv_stmt)).scalars().all())
        feedback = list((await self.session.execute(fb_stmt)).scalars().all())
        return {"interviews": interviews, "feedback": feedback}

    async def get_recent_communications(self, limit: int = 10) -> List[Communication]:
        stmt = (
            select(Communication)
            .where(Communication.org_id == self.org_id)
            .order_by(Communication.created_at.desc())
            .limit(limit)
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def get_agent_execution_count(self) -> int:
        stmt = select(func.count(AgentExecutionLog.id)).where(
            AgentExecutionLog.org_id == self.org_id
        )
        return int((await self.session.scalar(stmt)) or 0)
