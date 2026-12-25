# TalentFlow AI — Development Roadmap, Dependencies & Risks

**Document Version:** 1.0 (Planning Baseline)  
**Target:** Commercial-grade v1 SaaS launch through incremental, shippable vertical slices.  
**Team Assumption:** 2–3 full-stack/AI engineers (adjust calendar durations proportionally if solo developer).

---

## 1. Phase Overview

```mermaid
flowchart LR
    P0["Phase 0: Foundation & Security (Wks 1-2)"]
    P1["Phase 1: Core ATS & Jobs (Wks 3-4)"]
    P2["Phase 2: Resume Parsing & Bulk Pipeline (Wks 5-7)"]
    P3["Phase 3: AI Matching & Semantic Search (Wks 8-9)"]
    P4["Phase 4: Screening, Interviews & Feedback (Wks 10-12)"]
    P5["Phase 5: Copilot, Email Automation & AI Ops (Wks 13-15)"]
    P6["Phase 6: Analytics, Compliance & Launch Hardening (Wks 16-18)"]

    P0 --> P1 --> P2 --> P3 --> P4 --> P5 --> P6
```

---

## 2. Phase-by-Phase Deliverables & Exit Criteria

### Phase 0 — Foundation, Infrastructure & Multi-Tenant Security (Weeks 1–2)
**Goal:** Runnable skeleton with rock-solid auth, DB, RLS, CI, and design system—before building domain features.
- Monorepo setup (`apps/web`, `apps/api`, `infra/docker-compose.yml` with Postgres 16 + `pgvector`, Redis 7, MinIO, Mailpit).
- FastAPI base: config, `structlog`, OpenTelemetry hooks, RFC 9457 error handler, `/health/live` & `/health/ready`.
- Alembic baseline: `users`, `organizations`, `memberships`, `invitations`, `refresh_tokens`, `audit_logs`, `tenant_quotas`, `usage_counters` + **RLS policies** + non-superuser `talentflow_app` DB role.
- Auth module: register, login, JWT + HttpOnly refresh rotation, email verification, password reset, org switcher, onboarding API.
- Next.js App Router scaffold: Tailwind + shadcn/ui theme tokens, OpenAPI-generated TS client, Auth routes, `/onboarding`, AppShell skeleton.
- Celery + Beat smoke test connected to Redis.
- **Exit Criteria:** Automated pytest verifies **0 cross-tenant leaks** under RLS across 2 seeded orgs; CI runs lint, typecheck, Alembic upgrade/downgrade, and unit tests.

### Phase 1 — Core ATS, Job Management & AI JD Generator (Weeks 3–4)
**Goal:** Recruiters can create orgs, invite teammates, create jobs, customize pipelines, and generate bias-checked JDs.
- Modules: `tenants` (members/RBAC), `jobs`, `job_rubrics`, `pipeline_stages`, `candidates` (manual CRUD), `pipeline` (Kanban board + stage transitions + audit history).
- AI Gateway foundation (`app/agents/llm_gateway.py`): Gemini SDK wrapper, structured output helper, `AI_MODE=mock`, token/cost metering, `ai_prompt_versions`, `ai_agent_runs`, `ai_agent_steps`.
- First LangGraph agent: `jd_generator_graph` (with inclusive/bias audit loop & weight normalization).
- Screens: `/dashboard` (v1 KPIs), `/jobs`, `/jobs/new` (split-pane AI JD editor + rubric builder), `/jobs/[id]/pipeline` (`@dnd-kit`), `/admin/members`, `/admin/pipelines`.
- **Exit Criteria:** End-to-end job creation with AI JD draft → rubric saved → manual candidate dragged across Kanban with stage-gate enforcement.

### Phase 2 — Resume Upload, Parsing & Bulk Processing (Weeks 5–7)
**Goal:** High-reliability single & bulk resume ingestion (up to 500 files/batch) with real-time SSE progress.
- Object storage service: presigned PUT/GET URLs (`tenants/{org_id}/...`), magic-byte validator, ZIP bomb & path-traversal defenses.
- Extraction pipeline: PyMuPDF, `python-docx`, Gemini Vision OCR fallback for scanned PDFs.
- LangGraph agent: `resume_parser_graph` (prompt-injection framing, structured JSON + confidence, repair retry, skill normalization, experience math, Gemini embeddings into `candidate_embeddings`, duplicate detection).
- Bulk orchestration: `upload_batches`, `upload_items`, Celery `parsing` queue with per-tenant Redis concurrency fairness, partial-failure retry, Redis Pub/Sub → SSE stream.
- Screens: `/uploads`, `/uploads/[batchId]`, `/candidates` (keyword/facet filters), `/candidates/duplicates`, `/candidates/[id]` (split parsed data + PDF viewer).
- **Exit Criteria:** 100-file mixed batch (PDF/DOCX/scanned/corrupt) completes without crashing API; corrupt file isolated with clear retry; duplicate pair detected and mergeable.

### Phase 3 — AI Candidate Matching & Hybrid Semantic Search (Weeks 8–9)
**Goal:** Explainable, rubric-grounded scoring and fast natural-language candidate retrieval.
- LangGraph agent: `candidate_matching_graph` (hard constraints, `pg_trgm` lexical + `pgvector` HNSW cosine + rubric LLM eval, deterministic evidence quote verifier, blind-scoring fairness toggle).
- Human override logging (`match_scores.human_override_*`) + async rubric re-score job.
- Natural-language hybrid search endpoint + UI toggle on `/candidates`.
- Offline eval harness v1: synthetic resume parse + matching calibration + prompt-injection test suites.
- Screens: Match Breakdown tab on `/candidates/[id]`, score badges/sorting on `/jobs/[id]/pipeline` & `/jobs/[id]/candidates`.
- **Exit Criteria:** Every quoted match span verified against `raw_text`; hybrid search < 800 ms on 10k seeded resumes; rubric edit cleanly triggers idempotent re-score.

### Phase 4 — AI Screening Assistant, Interview Scheduling & Feedback (Weeks 10–12)
**Goal:** Complete end-to-end hiring loop from screening through panel decision.
- Screening module + `screening_assistant_graph` (AI disclosure, protected-class output filter, max turns, human escalation, transcript/notes eval).
- Interviews module: templates, manual slot publishing, atomic self-booking lock, `.ics` generation, Resend/Mailpit invite notifications.
- Feedback module: structured scorecards, **blind feedback enforcement**, overdue reminder Beat tasks, AI panel feedback synthesis.
- External Candidate Portal (`(portal)`): `/portal/screening/[token]`, `/portal/booking/[token]`, expired state.
- Screens: `/jobs/[id]/screening`, `/interviews`, `/interviews/[id]`, feedback tab on `/candidates/[id]`.
- *Optional fast-follow inside/after Phase 4:* Google Calendar & Microsoft Graph OAuth free-busy sync.
- **Exit Criteria:** Full flow verified via Playwright E2E (invite → candidate completes AI screening → books slot → 2 blind scorecards submitted → AI synthesis generated).

### Phase 5 — AI Recruitment Copilot, Email Automation & AI Ops (Weeks 13–15)
**Goal:** Deliver the flagship agentic experience, controllable outbound automation, and enterprise observability.
- Email module: sandboxed templates, automation rules, `email_composer_graph`, provider adapter + signed webhook ingestion, suppression list, idempotency.
- LangGraph `copilot_graph`: RBAC-scoped read tools, `hitl_approvals` table, LangGraph `interrupt()`/`resume()`, streaming SSE tokens/citations/approval cards.
- AI Agent Monitoring (`ai_ops`): overview KPIs, run/trace explorer with PII redaction, failed run replay, prompt registry viewer, per-tenant budget caps & kill switches.
- Screens: `CopilotDrawer` (global), `/copilot`, `/approvals`, `/emails`, `/ai-ops`, `/ai-ops/runs`, `/ai-ops/prompts`.
- **Exit Criteria:** Prompt-injection attempt via resume cannot make Copilot send an email or query another tenant; HITL approval card pauses/resumes cleanly across API restarts via Postgres checkpointer.

### Phase 6 — Analytics, Admin Governance & Commercial Launch Hardening (Weeks 16–18)
**Goal:** Production readiness, SOC 2/GDPR foundations, load validation, and billing hooks.
- Analytics rollups (`analytics_daily_funnel`, `analytics_daily_ai_stats`), Celery Beat schedules, `analytics_insight_graph` executive digest, async CSV/PDF export.
- Admin & Compliance: GDPR candidate export & right-to-be-forgotten anonymization job, immutable `audit_logs` viewer, retention policy scheduler, MFA (TOTP) enforcement, quota/billing integration hooks (Stripe ready).
- Screens: `/analytics`, `/admin/organization`, `/admin/integrations`, `/admin/billing`, `/admin/audit-logs`.
- Launch Hardening: k6 load testing (concurrent bulk uploads + board queries), security audit (OWASP ZAP, cross-tenant pen tests), backup/PITR restore drill, PgBouncer tuning, runbooks & alerting dashboards.
- **Exit Criteria:** All NFR targets verified in staging; restore drill succeeds; zero critical/high security findings.

### Post-v1 Roadmap (Phase 7+)
- Enterprise SSO (SAML 2.0 / OIDC), SCIM user provisioning.
- Public hosted careers page / apply widget per tenant.
- Two-way Google Calendar / Outlook sync + Zoom/Meet/Teams auto-links.
- Stripe self-serve billing & usage-based overages.
- Public REST API keys & outbound webhooks (Zapier/Slack/HRIS sync).
- Multi-language UI & multilingual resume/screening support.

---

## 3. Dependency Graph & Critical Path

| Dependency | Blocks | Mitigation / Prep Needed Early |
| :--- | :--- | :--- |
| PostgreSQL 16 + `pgvector` + RLS setup | All phases | Validate Docker image & `talentflow_app` role in Phase 0 |
| Google Gemini API access & quota tier | Phases 1–5 | Build `AI_MODE=mock` in Phase 1 so FE/BE dev never stalls on API limits |
| Object storage (S3/R2/MinIO) CORS & presign config | Phase 2 | Test presigned browser PUTs against MinIO early in Phase 2 |
| Transactional email domain (SPF/DKIM) | Phases 4–5 | Use Mailpit locally; verify staging sending domain 2 weeks before Phase 4 |
| Evaluation dataset (anonymized resumes + rubrics) | Phase 3+ | Curate 50–100 synthetic test resumes during Phase 1–2 |
| Legal/compliance review (AI disclosure, GDPR retention) | Commercial Launch | Start policy checklist during Phase 4 rather than week 17 |

---

## 4. Implementation Risk Register

| # | Risk | Likelihood | Impact | Mitigation Strategy |
| :--- | :--- | :---: | :---: | :--- |
| 1 | **Cross-tenant data leakage** (SQL, vector search, cache, S3, Copilot) | Low | Critical | Multi-layer isolation (RLS `FORCE` + composite FKs + injected `org_id` + S3 prefixes) + mandatory CI isolation test matrix. |
| 2 | **AI hallucination / unfair bias** eroding customer trust or legal compliance | Medium | Critical | Rubric-grounded scoring, deterministic evidence verification, blind scoring toggle, protected-class filters, HITL gates on rejections. |
| 3 | **Bulk resume upload choking API or Gemini quotas** | High | High | Presigned direct uploads, queue isolation, per-tenant Redis concurrency semaphore, exponential backoff, Flash model tiering. |
| 4 | **Scope creep** (building calendar/SSO/Stripe before core screening shines) | High | High | Enforce phase gates above; defer OAuth calendars/SSO/Stripe to post-core phases using clean abstraction interfaces. |
| 5 | **Prompt drift across Gemini model updates** | Medium | Medium | Pin model versions in config, store prompt hashes in `ai_prompt_versions`, run offline eval suite before promoting updates. |
| 6 | **Schema churn & vector re-embedding costs** | Medium | Medium | Store `embedding_model` per vector row; build background re-embed script rather than blocking migrations. |
| 7 | **Over-reliance on LangGraph complexity for simple calls** | Medium | Low | Only use LangGraph where multi-step branching, loops, retries, or HITL `interrupt()` add value; keep CRUD deterministic. |

---

## 5. Testing & Quality Assurance Strategy

| Test Layer | Tooling | Focus |
| :--- | :--- | :--- |
| **Backend Unit** | `pytest`, `pytest-asyncio` | Rubric weight math, stage gates, date overlap calc, evidence verifier, token cost calc, prompt-injection redaction. |
| **Multi-Tenant RLS Integration** | `pytest` + real Postgres (`pgvector`) | Assert Tenant A cannot read/update/delete/vector-match/download Tenant B rows across every module. |
| **API Contract** | FastAPI `TestClient` / `httpx` + OpenAPI schema diff | Status codes, RFC 9457 error shapes, RBAC matrix checks (all 6 roles). |
| **AI Agent Evals** | Custom eval runner (`AI_MODE=live` in staging) | Parse F1, match ranking correlation, adversarial prompt-injection & protected-class screening tests. |
| **Frontend Component & Type** | `tsc --noEmit`, ESLint, Vitest | Generated OpenAPI client sync, form validation, blind-feedback UI states, HITL cards. |
| **End-to-End** | Playwright | Onboarding → AI JD → bulk upload → Kanban move → screening portal → interview booking → Copilot HITL approve. |
| **Load & Resilience** | `k6` | 500-resume batch alongside concurrent Kanban/API traffic; Redis/Gemini fault-injection recovery. |

---

## 6. Planned Repository Folder Structure

*(Target layout for Phase 0 — NOT created yet.)*

```text
talentflow-ai/
├── docs/                          # Planning & architecture docs (created now)
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── TECHNICAL_ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── AI_AGENT_ARCHITECTURE.md
│   ├── API_SPECIFICATION.md
│   ├── UI_UX_SCREEN_MAP.md
│   └── DEVELOPMENT_ROADMAP.md
├── apps/
│   ├── web/                       # Next.js App Router + TypeScript + Tailwind + shadcn/ui
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (auth)/        # login, register, verify, reset, invite, onboarding
│   │   │   │   ├── (portal)/      # candidate screening chat & interview booking
│   │   │   │   └── (app)/         # dashboard, jobs, candidates, uploads, interviews, emails, approvals, copilot, analytics, ai-ops, admin
│   │   │   ├── components/        # ui/ (shadcn), layout/, ai/, candidates/, pipeline/, charts/
│   │   │   ├── hooks/             # SSE, query hooks, keyboard shortcuts
│   │   │   ├── lib/               # api/ (generated OpenAPI client), auth/, utils/, validators/
│   │   │   └── stores/            # minimal Zustand UI state
│   │   └── package.json
│   └── api/                       # Python 3.12 + FastAPI + SQLAlchemy + Celery + LangGraph
│       ├── app/
│       │   ├── main.py
│       │   ├── core/              # config, db (RLS), redis, s3, security, logging, errors, telemetry
│       │   ├── modules/           # auth, tenants, jobs, candidates, parsing, matching, pipeline, screening, interviews, feedback, emails, copilot, analytics, ai_ops, audit
│       │   ├── agents/            # llm_gateway.py, checkpointer.py, guardrails/, prompts/, graphs/, tools/, evals/
│       │   └── workers/           # celery_app.py, queues.py, schedules.py, tasks/
│       ├── migrations/            # Alembic revisions
│       ├── tests/                 # unit/, integration/ (RLS), contract/, e2e_api/
│       └── pyproject.toml
├── infra/
│   ├── docker-compose.yml         # postgres (pgvector), redis, minio, mailpit
│   ├── postgres/init/             # extensions + non-superuser talentflow_app role
│   └── scripts/                   # openapi export, dev seed, eval runner
└── .github/workflows/             # CI lint, typecheck, RLS tests, build, eval gate
```
