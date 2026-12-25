# TalentFlow AI — Technical Architecture

**Document Version:** 1.0 (Planning Baseline)  
**Status:** Pre-Implementation Blueprint

---

## 1. Architectural Style & Design Principles

TalentFlow AI follows a **modular monolith backend** (FastAPI + domain modules) paired with **dedicated asynchronous workers** (Celery) and a **modern SSR/CSR web frontend** (Next.js App Router). This avoids premature microservice overhead while enforcing crisp domain boundaries that can be extracted later if scale demands.

### Guiding Principles
1. **Strict Tenant Isolation First:** Every database session, cache key, Celery task payload, vector query, and object-storage key carries and enforces `org_id`.
2. **Async-First for Heavy & AI Work:** Resume parsing, OCR, embeddings, LLM matching, bulk imports, and email dispatch never block HTTP request threads.
3. **Human-in-the-Loop by Design:** AI agents write proposals/drafts and use LangGraph interrupts before irreversible external side effects.
4. **Provider Abstraction:** Gemini, object storage, email delivery, and calendar sync sit behind clean Python protocols/interfaces for testability and future swap-ability.
5. **Single Source of Truth Contracts:** FastAPI Pydantic v2 schemas generate OpenAPI 3.1 specs, which generate strict TypeScript clients for Next.js.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        Web["Recruiter Web App (Next.js / TS / shadcn/ui)"]
        Portal["Candidate Portal (Signed Token Routes)"]
    end

    subgraph Edge["Edge / Gateway"]
        CDN["CDN / TLS Termination / WAF"]
    end

    subgraph App["Application Tier"]
        FE["Next.js Server (App Router / SSR)"]
        API["FastAPI Backend (Modular Monolith)"]
        SSE["SSE Stream Endpoint (Redis Pub/Sub)"]
    end

    subgraph Workers["Async Worker Tier (Celery)"]
        WParse["Worker: parsing queue"]
        WAI["Worker: ai_matching & ai_screening queues"]
        WEmail["Worker: emails queue"]
        WDefault["Worker: default & analytics queues"]
        Beat["Celery Beat (Scheduler)"]
    end

    subgraph AI["AI & Orchestration"]
        LG["LangGraph Runtime (Postgres Checkpointer)"]
        Gemini["Google Gemini API (Flash / Pro / Embeddings)"]
    end

    subgraph Data["Data & Infrastructure"]
        PG["PostgreSQL 16 + pgvector + pg_trgm (RLS)"]
        Redis["Redis 7 (Broker, Cache, Rate Limit, Pub/Sub)"]
        S3["Object Storage (S3 / R2 / MinIO)"]
        EmailSvc["Email Provider (Resend / SES / SendGrid)"]
        CalSvc["Calendar Providers (Google / MS Graph)"]
    end

    subgraph Obs["Observability"]
        OTel["OpenTelemetry Collector"]
        Metrics["Prometheus / Grafana"]
        Logs["Structured JSON Logs (structlog)"]
    end

    Web --> CDN
    Portal --> CDN
    CDN --> FE
    CDN --> API
    FE --> API
    Web --> SSE
    API --> PG
    API --> Redis
    API --> S3
    API --> SSE
    SSE --> Redis
    API -->|"Enqueue tasks"| Redis
    Redis --> WParse
    Redis --> WAI
    Redis --> WEmail
    Redis --> WDefault
    Beat --> Redis
    WParse --> S3
    WParse --> PG
    WParse --> LG
    WAI --> PG
    WAI --> LG
    WAI --> Redis
    WEmail --> EmailSvc
    WEmail --> PG
    WDefault --> PG
    WDefault --> CalSvc
    LG --> Gemini
    LG --> PG
    API --> OTel
    Workers --> OTel
    OTel --> Metrics
    OTel --> Logs
```

---

## 3. Technology Stack & Justification

| Layer | Technology | Role & Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | Next.js (App Router), React 19, TypeScript (strict) | SSR for fast shells & SEO-friendly portals, route groups for auth/app/portal isolation, strong typing. |
| **Styling & UI** | Tailwind CSS + shadcn/ui (Radix primitives) | Accessible, composable, maintainable design system with full code ownership and dark/light theme tokens. |
| **Frontend State & Data** | TanStack Query v5, Zustand, React Hook Form + Zod | Server-cache invalidation + optimistic Kanban updates; minimal client store for UI/sidebar/org state. |
| **Visualization** | Recharts, `@dnd-kit` | Composable analytics charts; accessible drag-and-drop recruitment pipeline boards. |
| **Backend API** | Python 3.12+, FastAPI, Pydantic v2, Uvicorn/Gunicorn | Async I/O performance, native AI ecosystem compatibility, automatic OpenAPI 3.1 generation. |
| **ORM & Migrations** | SQLAlchemy 2.0 (async `asyncpg`), Alembic | Explicit typed queries, clean RLS session hooks, deterministic schema & extension migrations. |
| **Database** | PostgreSQL 16+ with `pgvector`, `pg_trgm`, `pgcrypto` | Single transactional store for relational ATS data, RLS, LangGraph checkpoints, full-text + vector similarity. |
| **Cache / Broker** | Redis 7+ | Celery broker, rate limiting (token bucket), idempotency locks, short-lived caches, SSE pub/sub. |
| **Background Jobs** | Celery 5+ + Celery Beat | Mature queue routing, retries with exponential backoff, concurrency caps, scheduled rollups/reminders. |
| **AI Orchestration** | LangGraph (`langgraph-checkpoint-postgres`) | Stateful cyclic graphs, deterministic tool routing, durable HITL `interrupt()`/`resume()`, per-node telemetry. |
| **LLM & Embeddings** | Google Gemini API (`google-genai` SDK) | Structured JSON outputs, large context for long resumes/transcripts, fast/cheap Flash + high-reasoning Pro tiers, embeddings. |
| **Document Processing** | PyMuPDF (`pymupdf`), `python-docx`, Tesseract / Gemini Vision OCR fallback | Fast native PDF/DOCX extraction with OCR fallback for scanned resumes. |
| **Object Storage** | S3-compatible (MinIO locally; R2/S3 in prod) | Presigned direct uploads/downloads, lifecycle retention, SSE encryption, zero API memory pressure. |
| **Observability** | `structlog`, OpenTelemetry, Prometheus | Correlated `request_id` / `tenant_id` / `agent_run_id` logs, queue & latency SLOs, token cost metering. |

---

## 4. Backend Modular Architecture (`apps/api`)

The FastAPI service uses a **Domain-Driven Modular Monolith** structure. Each module exposes a clean router, service layer, repository layer, and Pydantic schemas. Cross-module communication goes through service interfaces or domain events—never by importing another module's internal repository directly.

| Module | Path | Responsibilities |
| :--- | :--- | :--- |
| `core` | `app/core/` | Config (`pydantic-settings`), security (JWT/Argon2id/HMAC tokens), DB session + RLS context manager, Redis client, S3 client, rate limiter, structured logging, error hierarchy. |
| `auth` | `app/modules/auth/` | Registration, login, refresh rotation, logout, MFA (TOTP), password reset, email verification, SSO hooks. |
| `tenants` | `app/modules/tenants/` | Organization onboarding, tenant settings, memberships, RBAC policies, invitations, quota enforcement. |
| `jobs` | `app/modules/jobs/` | Job CRUD, lifecycle transitions, weighted rubric versioning, pipeline stage templates, public apply config. |
| `candidates` | `app/modules/candidates/` | Candidate CRM profiles, deduplication/merge, tags/pools, GDPR export/anonymization, resume file metadata. |
| `parsing` | `app/modules/parsing/` | Upload presign, file validation (magic bytes, size, zip safety), bulk batch tracking, parsing orchestration. |
| `matching` | `app/modules/matching/` | Hybrid search (SQL + `pg_trgm` + `pgvector`), match score persistence, re-scoring triggers, human overrides. |
| `pipeline` | `app/modules/pipeline/` | Applications, Kanban stage transitions, stage-gate validators, transition audit trail. |
| `screening` | `app/modules/screening/` | Screening templates, candidate magic-link sessions, turn handling, transcript analysis, escalation queue. |
| `interviews` | `app/modules/interviews/` | Interview templates, scheduling slots, candidate self-booking, ICS generation, calendar provider sync. |
| `feedback` | `app/modules/feedback/` | Structured scorecards, blind feedback visibility rules, overdue reminders, AI synthesis trigger. |
| `emails` | `app/modules/emails/` | Templates, safe variable rendering, automation rules, provider adapter, webhook ingestion, suppression list. |
| `copilot` | `app/modules/copilot/` | Copilot threads, SSE streaming bridge, HITL approval resolution, tool RBAC enforcement. |
| `analytics` | `app/modules/analytics/` | Rollup readers, dashboard KPIs, funnel/SLA queries, async CSV/PDF export orchestration. |
| `ai_ops` | `app/modules/ai_ops/` | Agent run logs, trace viewer API, cost/token aggregation, prompt registry, dead-letter replay, budget caps. |
| `audit` | `app/modules/audit/` | Append-only audit event writer/reader for security, PII access, and compliance exports. |
| `agents` | `app/agents/` | All LangGraph graphs, Gemini client wrapper, prompt templates, tool definitions, PII redactor, evaluators. |
| `workers` | `app/workers/` | Celery app config, queue definitions, task wrappers, Beat schedules, retry/DLQ handlers. |

---

## 5. Frontend Architecture (`apps/web`)

Using Next.js App Router with three isolated route groups:
- `src/app/(auth)/` — Login, register, verify email, forgot/reset password, accept invite.
- `src/app/(portal)/` — External unauthenticated candidate flows (signed expiring tokens): AI screening chat, interview self-scheduling, optional public job apply page.
- `src/app/(app)/` — Authenticated tenant workspace (wrapped in AuthGuard, OrgProvider, CopilotDrawerProvider, AppShell).

### Layering Rules
- **Server Components (RSC)** handle layout shells, metadata, and initial non-sensitive bootstrap checks.
- **Client Components + TanStack Query** handle interactive tables, Kanban drag-and-drop, SSE progress streams, and Copilot streaming.
- **API Client** (`src/lib/api/`): auto-generated from FastAPI OpenAPI schema, wrapped with a fetch interceptor that attaches Authorization header, handles single-flight 401 refresh rotation, and maps RFC 9457 error envelopes to toast/form errors.
- **No direct secret or AI calls from Next.js**: all business logic, Gemini calls, and DB queries live exclusively in FastAPI.

---

## 6. Core Data Flows

### 6.1 Bulk Resume Upload → Parse → Embed → Match Flow
```mermaid
sequenceDiagram
    actor R as Recruiter
    participant FE as Next.js Web
    participant API as FastAPI
    participant S3 as Object Storage
    participant DB as PostgreSQL + pgvector
    participant Q as Redis / Celery
    participant AI as LangGraph + Gemini

    R->>FE: Drop 100 PDFs + select Job
    FE->>API: POST /api/v1/batches/presign
    API->>DB: Create upload_batch & upload_items (status=awaiting_upload)
    API-->>FE: Return batch_id + presigned PUT URLs
    par Direct browser uploads
        FE->>S3: PUT tenants/{org_id}/resumes/{file_id}.pdf
    end
    FE->>API: POST /api/v1/batches/{id}/start
    API->>Q: Enqueue fan-out parsing tasks (queue=parsing)
    API-->>FE: 202 Accepted + SSE stream URL
    FE->>API: GET /api/v1/batches/{id}/events (SSE)
    loop Per file (concurrency-capped)
        Q->>S3: Download & validate magic bytes
        Q->>AI: Run resume_parser_graph (extract -> OCR? -> structure -> validate -> embed)
        AI->>DB: Upsert candidate + resume_versions + embedding + dedup flags
        Q->>Q: Emit progress event to Redis Pub/Sub
        Q->>Q: Enqueue match task (queue=ai_matching)
        Q->>AI: Run candidate_matching_graph (hybrid score + rubric eval)
        AI->>DB: Save match_scores + evidence spans
        Q->>Q: Emit completed event to Redis Pub/Sub
    end
    API-->>FE: Stream real-time progress updates
```

### 6.2 Request-Time Multi-Tenant Isolation Flow
1. Request enters FastAPI → `RequestIDMiddleware` attaches `X-Request-ID`.
2. `AuthMiddleware / Dependency` validates JWT signature, expiration, token revocation, and extracts `(user_id, org_id, role, session_id)`.
3. Route validates required RBAC permission (e.g., `candidates:write`).
4. `get_tenant_db()` opens an async SQLAlchemy transaction and executes:
   ```sql
   SELECT set_config('app.current_tenant_id', :org_id, true);
   SELECT set_config('app.current_user_id', :user_id, true);
   ```
   (`is_local = true` guarantees settings reset automatically when the transaction ends—zero connection-pool leakage.)
5. PostgreSQL **Row-Level Security** policies automatically restrict every `SELECT`, `INSERT`, `UPDATE`, and `DELETE` to rows where `org_id = current_setting('app.current_tenant_id', true)::uuid`.
6. Background Celery tasks explicitly pass `org_id` in signed/internal task arguments and open the exact same `tenant_db_session(org_id)` context manager.

---

## 7. Celery Queue Topology & Backpressure

| Queue | Concurrency Profile | Tasks | Retry / Timeout Policy |
| :--- | :--- | :--- | :--- |
| `default` | Medium | Notifications, audit flush, GDPR exports, webhooks | 3 retries, exp backoff, 60s soft timeout |
| `parsing` | CPU/IO-bound | File validation, ZIP extraction, PyMuPDF/OCR, `resume_parser_graph` | 3 retries, 180s soft timeout, DLQ on fail |
| `ai_matching` | Rate-limited (API) | `candidate_matching_graph`, rubric re-scoring batches | 5 retries on 429/5xx with jitter, 120s timeout |
| `ai_screening` | Low latency | `screening_assistant_graph` turn evaluation, scorecard synthesis | 3 retries, 60s timeout |
| `emails` | Strictly rate-limited | Template render, provider dispatch, bounce sync | 5 retries, idempotency key per message |
| `analytics` | Low priority | Hourly/daily metric rollups, AI executive digest, retention purge | 2 retries, 300s timeout |

**Per-Tenant Fairness:** Redis-backed semaphore/rate counter prevents one tenant uploading 500 resumes from starving another tenant's 5-resume upload or interactive Copilot calls.

---

## 8. Security Architecture

- **Authentication:** Argon2id password hashes; ES256/RS256 or strong HS256 rotated JWT access tokens (15 min TTL); opaque cryptographically random refresh tokens stored SHA-256 hashed in DB inside `HttpOnly; Secure; SameSite=Lax` cookies.
- **Candidate Portal Tokens:** HMAC-signed or DB-backed opaque tokens scoped to a single `screening_session_id` or `interview_invite_id` with short expiration and single-use/bounded-turn checks.
- **Prompt Injection Defense:** Untrusted resume/email text is always placed inside clearly delimited XML/data blocks with system instructions prohibiting instruction-following from inside candidate content; structured tool outputs are validated strictly against Pydantic schemas before any DB write.
- **Upload Safety:** Presigned PUT enforces Content-Length & Content-Type; worker verifies file magic bytes, strips active PDF scripts where applicable, blocks ZIP bombs (ratio + file count + total uncompressed byte limits), and blocks path traversal (`../`).
- **Secrets Management:** Environment variables in local Dev (`.env` gitignored); AWS Secrets Manager / GCP Secret Manager / Vault in production. OAuth refresh tokens stored AES-256-GCM encrypted using a KMS-managed data key.
- **Security Headers & CORS:** Strict CSP, HSTS, `X-Content-Type-Options: nosniff`, explicit origin allowlist for CORS.

---

## 9. Deployment & Environment Strategy

| Environment | Topology | Purpose |
| :--- | :--- | :--- |
| **Local Dev** | Docker Compose: `postgres` (pgvector), `redis`, `minio` (S3), `mailpit` (SMTP catch-all); Next.js & FastAPI/Celery hot-reload | Fast developer loop, zero cloud dependency except optional Gemini key (mock mode supported for CI/tests). |
| **CI / Test** | Ephemeral Postgres (pgvector) + Redis containers; mocked Gemini deterministic fixtures | Unit, RLS isolation tests, API contract tests, Playwright E2E smoke tests. |
| **Staging** | Mirror of prod at smaller sizing (managed PG + Redis + S3 + container platform) | Prompt regression evals, load tests, webhook verification. |
| **Production** | Containerized (ECS / Cloud Run / Kubernetes): autoscaled Next.js, FastAPI, Celery worker groups; managed PostgreSQL 16 (pgvector, Multi-AZ, PITR backups); managed Redis; S3/R2 with lifecycle rules; Cloudflare/ALB WAF | HA commercial SaaS operation. |

---

## 10. Key Technical Risks & Architectural Mitigations

| Risk | Mitigation |
| :--- | :--- |
| **Cross-tenant data leak via bug or pooled DB connection** | Postgres RLS with `SET LOCAL`, dedicated non-superuser app DB role, automated CI tests attempting cross-tenant reads/writes on every endpoint and vector query. |
| **Gemini API latency spikes or 429 rate limits** | Queue isolation, exponential backoff with jitter, model tiering (Flash default), per-tenant token bucket, circuit breaker degrading cleanly to manual ATS workflows. |
| **Non-deterministic LLM output breaking parsers** | Strict Gemini Structured Outputs (`response_schema` via Pydantic), automatic repair pass (max 1 retry), fallback status flagging for human review. |
| **Connection exhaustion from async FastAPI + Celery + LangGraph** | PgBouncer (transaction pooling) in prod; bounded SQLAlchemy pool sizes; ensure `SET LOCAL` works cleanly with transaction pooling. |
| **Large file / ZIP bombs crashing workers** | Presigned direct uploads, memory-capped streaming reads, hard uncompressed size & file-count limits, worker `max_tasks_per_child` recycling. |
| **Stale analytics queries slowing OLTP tables** | Separate `analytics` Celery queue populating rollup tables; read-only replica option as tenant volume grows. |
