"""Unit & integration tests covering all required Copilot scenarios."""

from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.main import create_app
from app.modules.copilot.db import dispose_copilot_db, init_copilot_db


@pytest.fixture
async def copilot_client(monkeypatch):
    from pydantic import SecretStr
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "gemini_api_key", SecretStr(""))
    await dispose_copilot_db()
    await init_copilot_db(force_url="sqlite+aiosqlite:///:memory:")
    app = create_app(
        Settings(
            app_env="test",
            app_debug=False,
            log_format="json",
            gemini_api_key=SecretStr(""),
        )
    )
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        yield client
    await dispose_copilot_db()


async def test_1_candidate_search_returns_real_db_records(copilot_client: AsyncClient):
    resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Find candidates who have Python, React and more than 3 years of experience."},
        headers={"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["intent"] == "candidate_search"
    names = [c["name"] for c in body["candidate_cards"]]
    assert "Rahul Sharma" in names
    assert "Zara Secret" not in names  # rival org excluded


async def test_2_job_matching_uses_real_match_evaluations(copilot_client: AsyncClient):
    resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Find the best candidates for our Senior UI/UX Designer position."},
        headers={"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["agent_name"] == "candidate_matching_agent"
    scores = {c["name"]: c["match_score"] for c in body["candidate_cards"]}
    assert scores["Marcus Bennett"] == 95.0
    assert scores["Maya Kulkarni"] == 84.0
    assert scores["Liam Brooks"] == 58.0


async def test_3_followup_questions_retain_context(copilot_client: AsyncClient):
    headers = {"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"}
    first = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Find candidates for Senior UI/UX Designer."},
        headers=headers,
    )
    conv_id = first.json()["conversation_id"]

    second = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={
            "conversation_id": conv_id,
            "message": "Which one has the strongest enterprise SaaS experience?",
        },
        headers=headers,
    )
    assert second.status_code == 200
    assert "Marcus Bennett" in second.json()["short_answer"]

    third = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={
            "conversation_id": conv_id,
            "message": "Prepare interview questions for that candidate.",
        },
        headers=headers,
    )
    assert third.status_code == 200
    assert third.json()["agent_name"] == "interview_intelligence_agent"
    assert "Marcus Bennett" in third.json()["short_answer"]


async def test_4_missing_info_communicated_accurately(copilot_client: AsyncClient):
    resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Does Rahul have 5 years of React experience?"},
        headers={"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"},
    )
    assert resp.status_code == 200
    text = resp.json()["short_answer"].lower()
    assert "does not establish" in text or "verify" in text
    assert any(g["kind"] == "unverified" for g in resp.json()["grounding_items"])


async def test_5_cross_organization_data_isolated(copilot_client: AsyncClient):
    resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Give me a summary of our active jobs."},
        headers={"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"},
    )
    assert "Chief Secret Architect" not in str(resp.json())

    # Cross-org conversation read blocked
    created = resp.json()["conversation_id"]
    other_org = await copilot_client.get(
        f"/api/v1/copilot/conversations/{created}",
        headers={"X-Org-Id": "org-rival", "X-User-Id": "u1", "X-User-Role": "owner"},
    )
    assert other_org.status_code == 404


async def test_6_unauthorized_action_blocked(copilot_client: AsyncClient):
    resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Move Rahul to the Interview stage."},
        headers={"X-Org-Id": "org-acme", "X-User-Id": "viewer1", "X-User-Role": "viewer"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "blocked" in body["short_answer"].lower()
    assert body.get("pending_action") is None


async def test_7_interview_scheduling_requires_details(copilot_client: AsyncClient):
    resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Schedule an interview with Priya tomorrow at 11 AM."},
        headers={"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "interviewer" in body["short_answer"].lower()
    assert body.get("pending_action") is None


async def test_8_email_draft_never_claimed_sent_and_idempotent(copilot_client: AsyncClient):
    headers = {"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"}
    stage = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Prepare an interview invitation email for Marcus Bennett."},
        headers=headers,
    )
    pending = stage.json()["pending_action"]
    assert pending is not None

    confirm1 = await copilot_client.post(
        "/api/v1/copilot/actions/confirm",
        json={"action_id": pending["id"], "decision": "approve"},
        headers=headers,
    )
    assert confirm1.status_code == 200
    assert confirm1.json()["result"]["email_sent"] is False
    assert "not sent" in confirm1.json()["result"]["message"].lower()

    # Duplicate execution prevented
    confirm2 = await copilot_client.post(
        "/api/v1/copilot/actions/confirm",
        json={"action_id": pending["id"], "decision": "approve"},
        headers=headers,
    )
    assert confirm2.json()["duplicate_prevented"] is True


async def test_9_analytics_matches_database_counts(copilot_client: AsyncClient):
    resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "How many candidates are currently waiting for interviews?"},
        headers={"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"},
    )
    assert resp.status_code == 200
    # Seed has 2 Acme applications in Interview stage (Priya + Aisha); Rival org excluded
    assert "2 candidate(s)" in resp.json()["short_answer"]


async def test_10_resume_analysis_and_upload_reference_evidence(copilot_client: AsyncClient):
    headers = {"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"}
    txt_resume = (
        b"Jordan Lee\njordan@example.com\nB.Sc Computer Science\n"
        b"Built Python FastAPI microservices and React dashboards over 4 years."
    )
    resp = await copilot_client.post(
        "/api/v1/copilot/chat/upload",
        data={"message": "Analyse this resume and summarise the candidate."},
        files={"file": ("Jordan_Lee.txt", txt_resume, "text/plain")},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["agent_name"] == "resume_intelligence_agent"
    assert "Jordan_Lee.txt" in body["short_answer"]
    assert any(s["label"] == "Jordan_Lee.txt" for s in body["sources"])


async def test_11_unclear_question_asks_for_clarification(copilot_client: AsyncClient):
    resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "blargle zorb"},
        headers={"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"},
    )
    assert resp.status_code == 200
    assert resp.json()["intent"] == "clarification_needed"
    assert "clarify" in resp.json()["short_answer"].lower()


async def test_12_feedback_and_streaming_and_status(copilot_client: AsyncClient, monkeypatch):
    # Force deterministic offline mode in test regardless of local backend/.env
    from pydantic import SecretStr
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "gemini_api_key", SecretStr(""))
    headers = {"X-Org-Id": "org-acme", "X-User-Id": "u1", "X-User-Role": "recruiter"}
    status_resp = await copilot_client.get("/api/v1/copilot/status", headers=headers)
    assert status_resp.status_code == 200
    assert status_resp.json()["gemini_configured"] is False
    assert "GEMINI_API_KEY" in status_resp.json()["missing_credentials"]

    stream_resp = await copilot_client.post(
        "/api/v1/copilot/chat",
        json={"message": "Why are candidates getting stuck in the recruitment process?", "stream": True},
        headers=headers,
    )
    assert stream_resp.status_code == 200
    assert "text/event-stream" in stream_resp.headers["content-type"]
    assert "event: final" in stream_resp.text

    convs = await copilot_client.get("/api/v1/copilot/conversations", headers=headers)
    cid = convs.json()["data"][0]["id"]
    detail = await copilot_client.get(f"/api/v1/copilot/conversations/{cid}", headers=headers)
    mid = detail.json()["messages"][-1]["id"]
    fb = await copilot_client.post(
        "/api/v1/copilot/feedback",
        json={"conversation_id": cid, "message_id": mid, "rating": "helpful"},
        headers=headers,
    )
    assert fb.status_code == 200
    assert fb.json()["recorded"] is True
