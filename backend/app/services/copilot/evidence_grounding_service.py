"""Evidence grounding, uncertainty classification, and recruitment fairness filters."""

from __future__ import annotations

import re
from typing import Any, Dict, List

PROTECTED_ATTRIBUTES = (
    "age",
    "gender",
    "religion",
    "ethnicity",
    "race",
    "marital status",
    "pregnant",
    "disability",
    "nationality",
)


class EvidenceGroundingService:
    """Labels facts vs interpretations vs missing/unverified data and checks fairness."""

    @staticmethod
    def build_grounding_label(kind: str, text: str) -> Dict[str, str]:
        # kind: verified | interpretation | missing | unverified | conflicting
        return {"kind": kind, "detail": text}

    @staticmethod
    def sanitize_for_fairness(text: str) -> str:
        """Ensure recruitment evaluation advice never relies on protected attributes."""
        cleaned = text
        for term in PROTECTED_ATTRIBUTES:
            pattern = re.compile(rf"\b{re.escape(term)}\b", re.IGNORECASE)
            if pattern.search(cleaned):
                cleaned = pattern.sub("[redacted-protected-attribute]", cleaned)
        return cleaned

    @staticmethod
    def check_skill_duration_claim(
        skill: str,
        required_years: float,
        resume_text: str,
        total_years: float | None,
    ) -> Dict[str, Any]:
        """Distinguish verified project mention vs unproven skill-specific tenure."""
        text_l = resume_text.lower()
        skill_l = skill.lower()
        if skill_l not in text_l:
            return {
                "status": "missing",
                "message": (
                    f"The available resume text does not mention {skill} experience. "
                    "I recommend verifying this directly with the candidate."
                ),
            }

        # Check explicit year range next to skill e.g. "React ... since 2024"
        since_match = re.search(rf"{re.escape(skill_l)}.{{0,60}}since\s+(20\d{{2}})", text_l)
        if since_match:
            start_yr = int(since_match.group(1))
            approx_yrs = max(2026 - start_yr, 0)
            if approx_yrs < required_years:
                return {
                    "status": "unverified",
                    "message": (
                        f"The resume shows {skill} experience starting around {start_yr} "
                        f"(~{approx_yrs} years), which does not establish {required_years:g} full years "
                        f"of {skill}-specific experience. Verify during screening."
                    ),
                }

        explicit_match = re.search(
            rf"(\d+(?:\.\d+)?)\+?\s*years?.{{0,24}}{re.escape(skill_l)}", text_l
        )
        if explicit_match:
            found_yrs = float(explicit_match.group(1))
            if found_yrs >= required_years:
                return {
                    "status": "verified",
                    "message": f"Resume explicitly states {found_yrs:g}+ years of {skill} experience.",
                }
            return {
                "status": "unverified",
                "message": (
                    f"Resume states {found_yrs:g} years for {skill}, below {required_years:g} years."
                ),
            }

        return {
            "status": "unverified",
            "message": (
                f"The resume shows {skill} experience in listed projects"
                + (
                    f" (overall career: {total_years:g} yrs)"
                    if total_years is not None
                    else ""
                )
                + f", but it does not establish {required_years:g} full years of {skill}-specific experience. "
                "I recommend verifying this during screening."
            ),
        }
