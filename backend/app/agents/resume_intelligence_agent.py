"""Resume Intelligence Agent with real PDF/DOCX extraction and evidence grounding."""

from __future__ import annotations

import io
import re
from typing import Any, Dict, List, Optional

from app.services.copilot.context_manager import ContextManager
from app.services.copilot.data_retrieval_service import DataRetrievalService
from app.services.copilot.evidence_grounding_service import EvidenceGroundingService
from app.services.copilot.intent_classifier import KNOWN_SKILLS, IntentResult


def extract_text_from_upload(file_name: str, file_bytes: bytes) -> tuple[str, str]:
    """Extract raw text from uploaded PDF, DOCX, or TXT files."""
    lower = file_name.lower()
    if lower.endswith(".pdf"):
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages[:15]]
        return "\n".join(pages).strip(), "PDF"
    if lower.endswith(".docx"):
        from docx import Document

        doc = Document(io.BytesIO(file_bytes))
        lines = [p.text for p in doc.paragraphs if p.text.strip()]
        return "\n".join(lines).strip(), "DOCX"
    return file_bytes.decode("utf-8", errors="ignore").strip(), "TXT"


async def run_resume_intelligence_agent(
    *,
    query: str,
    intent: IntentResult,
    retriever: DataRetrievalService,
    context_state: Dict[str, Any],
    attachment_name: Optional[str] = None,
    attachment_text: Optional[str] = None,
) -> Dict[str, Any]:
    # Case 1: Uploaded resume attachment
    if attachment_name and attachment_text is not None:
        if len(attachment_text.strip()) < 20:
            return {
                "short_answer": f"Could not extract meaningful text from '{attachment_name}'. It may be scanned or image-based.",
                "warnings": ["Scanned PDF OCR requires configuring Gemini Vision / OCR worker."],
                "grounding_items": [{"kind": "missing", "detail": "Native text layer was empty or shorter than 20 characters."}],
                "sources": [{"label": attachment_name, "type": "attachment"}],
                "candidate_cards": [],
                "tables": [],
                "recommendations": ["Upload a text-based PDF/DOCX or enable OCR processing."],
                "context_updates": {},
            }

        text_l = attachment_text.lower()
        detected_skills = [s.title() for s in KNOWN_SKILLS if s in text_l]
        email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", attachment_text)
        years_match = re.search(r"(\d+(?:\.\d+)?)\+?\s*years?", text_l)
        edu_hits = [
            line.strip()
            for line in attachment_text.splitlines()
            if any(k in line.lower() for k in ("b.tech", "b.sc", "m.sc", "b.a.", "m.s.", "b.des", "m.des", "bachelor", "master", "university"))
        ][:3]
        missing: List[str] = []
        if not email_match:
            missing.append("Contact email not detected")
        if not edu_hits:
            missing.append("Education section not clearly identified")
        if not detected_skills:
            missing.append("No skills matched the configured skill taxonomy")

        snippet = attachment_text.strip()[:300]
        return {
            "short_answer": f"Parsed '{attachment_name}' and detected {len(detected_skills)} skill(s)"
            + (f" and ~{years_match.group(1)} years mentioned." if years_match else "."),
            "tables": [
                {
                    "title": f"Extracted Summary — {attachment_name}",
                    "columns": ["Field", "Extracted Value"],
                    "rows": [
                        ["Email", email_match.group(0) if email_match else "Not found"],
                        ["Skills", ", ".join(detected_skills) if detected_skills else "None detected"],
                        ["Education", "; ".join(edu_hits) if edu_hits else "Not clearly listed"],
                        ["Missing Info", "; ".join(missing) if missing else "None flagged"],
                    ],
                }
            ],
            "grounding_items": [
                {"kind": "verified", "detail": f"Extracted directly from attached file '{attachment_name}'."},
                *([{"kind": "missing", "detail": m} for m in missing]),
            ],
            "sources": [{"label": attachment_name, "type": "attachment"}],
            "candidate_cards": [],
            "warnings": ["Deterministic parser extraction used; verify tenure and project ownership during screening."],
            "recommendations": [
                "Verify skill-specific years of experience during the phone screen.",
                "Ask candidate to walk through one concrete project from the resume.",
            ],
            "detailed_analysis": f"Excerpt from attachment:\n\"{snippet}\"",
            "context_updates": {},
        }

    # Case 2: Inspect existing candidate resume in database
    cand = await retriever.find_candidate_by_text(query)
    if not cand:
        cid = ContextManager.get_focused_candidate_id(context_state)
        cand = await retriever.get_candidate_by_id(cid) if cid else None
    if not cand:
        return {
            "short_answer": "Please specify which candidate's resume to analyze, or attach a PDF/DOCX file.",
            "warnings": ["No candidate or resume attachment was identified."],
            "grounding_items": [{"kind": "missing", "detail": "Candidate reference missing."}],
            "sources": [],
            "candidate_cards": [],
            "tables": [],
            "recommendations": ["Name a candidate (e.g., 'Analyse Rahul's resume') or attach a PDF/DOCX."],
            "context_updates": {},
        }

    bundle = await retriever.get_resume_bundle(cand.id)
    resume = bundle["resume"]
    ext = bundle["extraction"]
    if not resume:
        return {
            "short_answer": f"No resume file is stored for {cand.full_name} in your organization.",
            "warnings": ["Resume text is unavailable."],
            "grounding_items": [{"kind": "missing", "detail": f"No tf_resumes record found for {cand.full_name}."}],
            "sources": [],
            "candidate_cards": [],
            "tables": [],
            "recommendations": ["Upload a resume via Resume Intelligence before running analysis."],
            "context_updates": {"focused_candidate_id": cand.id, "focused_candidate_name": cand.full_name},
        }

    # Special accurate check for skill-tenure claims e.g. "Does Rahul have 5 years of React?"
    if intent.skills and intent.min_years is not None:
        checks = [
            EvidenceGroundingService.check_skill_duration_claim(
                skill=sk.title(),
                required_years=intent.min_years,
                resume_text=resume.raw_text,
                total_years=cand.years_experience,
            )
            for sk in intent.skills
        ]
        summary_msg = " ".join(c["message"] for c in checks)
        return {
            "short_answer": summary_msg,
            "grounding_items": [
                {"kind": c["status"], "detail": c["message"]} for c in checks
            ],
            "sources": [{"label": resume.file_name, "type": "resume", "href": "/candidates"}],
            "candidate_cards": [],
            "tables": [],
            "warnings": ["Do not infer skill-specific tenure from total career duration."],
            "recommendations": [f"Ask {cand.full_name} to clarify hands-on duration and scope during screening."],
            "detailed_analysis": f"Resume evidence ({resume.file_name}):\n\"{resume.raw_text}\"",
            "context_updates": {"focused_candidate_id": cand.id, "focused_candidate_name": cand.full_name},
        }

    missing_fields = list(ext.missing_fields or []) if ext else ["Structured extraction not yet run"]
    return {
        "short_answer": (
            f"{cand.full_name} ({cand.current_title} at {cand.current_company}) has "
            f"{len(ext.skills if ext else cand.skills)} listed skills"
            + (f" across {cand.years_experience:g} career years." if cand.years_experience is not None else ".")
        ),
        "tables": [
            {
                "title": f"Resume Summary — {cand.full_name}",
                "columns": ["Section", "Details"],
                "rows": [
                    ["Skills", ", ".join((ext.skills if ext else cand.skills) or []) or "Not listed"],
                    ["Projects", "; ".join((ext.projects if ext else []) or []) or "Not specified"],
                    ["Education", "; ".join((ext.education if ext else []) or []) or "Not specified"],
                    ["Missing / Unverified", "; ".join(missing_fields) if missing_fields else "None flagged"],
                ],
            }
        ],
        "grounding_items": [
            {"kind": "verified", "detail": f"Grounded directly in stored resume '{resume.file_name}'."},
            *([{"kind": "unverified", "detail": m} for m in missing_fields]),
        ],
        "sources": [{"label": resume.file_name, "type": "resume", "href": "/candidates"}],
        "candidate_cards": [
            {
                "id": cand.id,
                "name": cand.full_name,
                "role": cand.current_title,
                "company": cand.current_company,
                "years_experience": cand.years_experience,
                "skills": cand.skills or [],
                "source": resume.file_name,
                "href": "/candidates",
            }
        ],
        "warnings": missing_fields,
        "recommendations": [
            f"Ask me to prepare tailored interview questions for {cand.full_name}.",
            "Verify missing or unverified requirements during screening.",
        ],
        "detailed_analysis": f"Source excerpt:\n\"{resume.raw_text}\"",
        "context_updates": {"focused_candidate_id": cand.id, "focused_candidate_name": cand.full_name},
    }
