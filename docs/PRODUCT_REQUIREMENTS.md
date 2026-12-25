# TalentFlow AI — Product Requirements Document (PRD)

**Document Version:** 1.0 (Planning Baseline)  
**Status:** Pre-Implementation Blueprint  
**Product:** TalentFlow AI — Agentic AI Recruitment & Talent Screening Platform  
**Target Market:** B2B SaaS (Startups, Mid-Market Companies, Enterprise Talent Teams, Staffing Agencies)

---

## 1. Executive Summary & Vision

TalentFlow AI is a commercial-grade, multi-tenant, agentic AI recruitment SaaS platform that automates repetitive sourcing, parsing, screening, matching, and coordination workflows while keeping human recruiters firmly in control of hiring decisions.

Unlike traditional Applicant Tracking Systems (ATS) that store static resumes and force manual triage, TalentFlow AI pairs a structured, auditable hiring system of record with **stateful LangGraph AI agents** powered by the **Google Gemini API**. Every AI action is explainable, traceable, cost-metered, tenant-isolated, and subject to human-in-the-loop (HITL) guardrails for high-impact decisions (candidate rejection, external emails, offer advancement).

### Core Value Proposition
- **10x faster screening:** Parse and rank hundreds of resumes per batch against structured job rubrics in minutes rather than days.
- **Explainable matching:** Replace black-box scores with evidence-linked criterion breakdowns (citations to resume spans, skill matches, gap analysis).
- **Autonomous yet controllable workflows:** Stateful agents handle JD drafting, adaptive screening Q&A, outreach drafting, and scheduling suggestions with configurable approval gates.
- **Enterprise-ready trust:** Strict multi-tenant isolation (PostgreSQL RLS), immutable audit logs, PII minimization, bias-awareness controls, and full AI agent observability.

---

## 2. Target Users & Personas

| Persona | Role | Primary Goals | Key Pain Points |
| :--- | :--- | :--- | :--- |
| **Organization Owner / VP of Talent** | `owner` | ROI, hiring velocity, compliance, billing/plan control, agency/entity governance | Lack of funnel visibility, inconsistent hiring bars, runaway vendor costs |
| **Workspace Admin / IT Ops** | `admin` | User provisioning, SSO/MFA, RBAC, email domains, AI budgets & monitoring | Shadow AI usage, weak auditability, security/GDPR exposure |
| **Senior Recruiter / Sourcer** | `recruiter` | Manage reqs, triage bulk resumes, run screening, move pipelines, coordinate interviews | Resume overload, repetitive emails, scattered tools |
| **Hiring Manager** | `hiring_manager` | Define role rubrics, review shortlists, calibrate feedback, make final hire decisions | Poor candidate signal from recruiters, slow feedback loops |
| **Interviewer** | `interviewer` | View assigned interview brief, submit structured scorecards quickly | Missing context before calls, clunky feedback forms |
| **Read-Only Stakeholder** | `viewer` | Track hiring status, export approved reports | Needs visibility without accidental edits or raw PII access |
| **Candidate (External Portal)** | *Unauthenticated / Magic-link token* | Complete AI screening Q&A, pick interview slots, view application status | Slow ghosting, repetitive forms, unclear process |

---

## 3. Product Scope & Functional Requirements

All 18 core capability modules below are part of the target product architecture. Delivery timing is phased in [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md).

### 3.1 Authentication & Organization Onboarding (`AUTH`)
- Email/password registration and login (Argon2id hashing), email verification, password reset.
- Short-lived JWT access tokens + rotating HttpOnly refresh tokens with revocation list.
- Organization (tenant) creation wizard during onboarding: org profile, slug, timezone, hiring preferences, default pipeline stages, team invites, email sender setup, and initial AI quota allocation.
- Multi-org membership support (a user can belong to multiple organizations and switch active tenant context cleanly).
- Optional MFA (TOTP) and Enterprise SSO (OIDC/SAML 2.0 in later phase).
- Acceptance Criteria: Unauthenticated users cannot access tenant routes; switching org refreshes scoped tokens and invalidates client cache.

### 3.2 Recruitment Dashboard (`DASH`)
- Role-aware landing page showing KPIs: open requisitions, active candidates, resumes awaiting review, pending approvals (HITL queue), interviews today/this week, average time-to-stage, AI hours saved / token spend summary.
- Actionable widgets: high-match new applicants, overdue interviewer scorecards, failing/stalled AI background jobs, pipeline stage distribution chart.
- Quick actions: Create Job, Upload Resumes, Open AI Copilot.

### 3.3 Job Management (`JOBS`)
- Full CRUD for job requisitions: title, department, location/remote mode, employment type, salary band, headcount, hiring team assignments, status lifecycle (`draft`, `pending_approval`, `open`, `paused`, `closed`, `archived`).
- Structured **Evaluation Rubric** per job: required/must-have skills, preferred skills, minimum experience, education/certifications, custom weighted scoring criteria (weights normalized to 100%).
- Per-job **Pipeline Template** customization and **Screening Configuration** (auto-parse, auto-match threshold, screening questions, auto-draft outreach toggle).
- Job versioning/audit history when rubrics change (option to re-score existing applicants asynchronously).
- Public hosted application link/embeddable endpoint (future phase / optional portal).

### 3.4 AI Job Description Generation (`AI-JD`)
- Guided input form (title, seniority, team context, core deliverables, must-have skills, comp range, tone) or brief free-text prompt.
- Generates structured JSON + rich markdown: summary, responsibilities, required vs. preferred qualifications, compensation/benefits framing, SEO/portal keywords, suggested screening questions, and draft **weighted evaluation rubric**.
- Automated **inclusive language & bias check** highlighting exclusionary or overly gendered phrasing with one-click fixes.
- Iterative conversational refinement ("make it more senior", "shorten by 30%") while preserving edit history.
- Explicit user review/apply action—AI never auto-publishes a job.

### 3.5 Resume Upload & Parsing (`PARSE`)
- Supported formats: PDF (native text & scanned OCR fallback), DOCX, TXT, RTF (max 10 MB per file, virus/MIME-type validation via magic bytes).
- Direct-to-object-storage upload using presigned URLs; backend never buffers huge files in API memory.
- Structured extraction into normalized schema: contact info, summary, work history (dates, titles, companies, duration calculation, achievements), education, certifications, skills (normalized against taxonomy), languages, links (LinkedIn/GitHub/portfolio).
- Extraction **confidence score** per section + raw text provenance snippets so recruiters can spot low-confidence parses.
- Duplicate detection (email hash + fuzzy name/phone + vector similarity) with merge/link prompt.
- Automatic embedding generation stored in `pgvector` for semantic retrieval.

### 3.6 Bulk Resume Processing (`BULK`)
- Drag-and-drop multi-file upload (up to 500 files per batch, or ZIP archive extraction in background worker with zip-bomb/path-traversal protection).
- Optional target job binding at upload time (or parse into talent pool without a job).
- Real-time batch dashboard powered by SSE (Server-Sent Events) / polling fallback showing per-file status: `queued`, `scanning`, `extracting`, `parsing`, `embedding`, `matching`, `duplicate_flagged`, `completed`, `failed`.
- Partial-failure resilience: one corrupt PDF never aborts the batch; failed items expose retry or manual entry actions.
- Rate-limited, backpressure-aware Celery fan-out respecting per-tenant AI concurrency and monthly token/resume quotas.

### 3.7 AI Candidate Matching (`MATCH`)
- **Hybrid Scoring Engine**:
  1. Hard eligibility filter / flags (work authorization, required licenses, location constraints — flagged for human review, not silently hidden unless tenant explicitly enables).
  2. Lexical + skill-overlap score (`pg_trgm` / exact normalized skills).
  3. Semantic similarity score (`pgvector` cosine distance between job & candidate embeddings).
  4. Rubric-grounded Gemini LLM evaluation producing per-criterion score (0–100), evidence quotes with resume line/section anchors, strengths, risks/gaps, and suggested interview probe questions.
- Recruiter transparency: clear visual breakdown separating *factual extracted matches* vs. *AI-inferred assessments*.
- Human override: recruiters can manually adjust fit tier or leave a reason note; overrides are logged as evaluation feedback (never auto-retraining silently).
- Idempotent re-scoring triggered when a job rubric is updated.

### 3.8 Candidate Management (`CAND`)
- Unified candidate profile (CRM-style record across multiple job applications) with tabs: Overview, Parsed Resume & Original PDF Viewer, Match Breakdown, Applications & Timeline, AI Screening Transcript, Interviews & Scorecards, Emails/Messages, Notes & `@mentions`, Audit Log.
- Global search & multi-facet filters (skills, years experience, location, stage, match score range, source, tag, uploaded date) plus **natural-language semantic search** via `pgvector`.
- Talent pools / custom tags / GDPR data export & right-to-be-forgotten anonymization/deletion workflow.
- Duplicate candidate merge tool preserving application histories and audit trails.

### 3.9 Recruitment Pipeline (`PIPE`)
- Kanban board per job with configurable stages (defaults: `Sourced`, `Applied`, `AI Screened`, `Recruiter Review`, `Hiring Manager Review`, `Interview`, `Offer`, `Hired`, `Rejected`, `Withdrawn`).
- Drag-and-drop stage transitions with optimistic UI updates and strict server-side validation.
- Stage-gate rules (e.g., require structured rejection reason; require minimum scorecard count before advancing to Offer; require approval before sending rejection email).
- Bulk stage actions (move, tag, trigger AI match, request screening, draft email).
- Full immutable transition history (`from_stage`, `to_stage`, `actor_type` = human/agent, `actor_id`, `reason`, `timestamp`).

### 3.10 AI Screening Assistant (`SCREEN`)
- Configurable per-job screening campaign: structured knockout/experience questions + adaptive AI follow-ups.
- Dual delivery modes:
  1. **Candidate Portal (Async Chat / Form):** Candidate accesses a signed, expiring, single-purpose link (no account creation required) to complete a conversational screening session.
  2. **Recruiter-Assisted Prep:** Generates tailored phone-screen scripts and evaluates uploaded call transcripts/notes.
- Strict guardrails: AI discloses it is an AI assistant, forbids asking protected-class questions (age, marital status, religion, medical, etc.), caps turns/time, and supports immediate human escalation request.
- Outputs structured screening summary, per-question rubric score, confidence/consistency flags, and recommended next step (`advance`, `clarify`, `hold`, `review_to_reject`) — never auto-rejects without human policy opt-in and audit log.

### 3.11 Interview Scheduling (`SCHED`)
- Interview templates by stage (e.g., 30m Screen, 60m Technical Panel, 45m Hiring Manager) with assigned interviewers and meeting format (video link placeholder/Zoom/Meet/Teams integration hooks, phone, onsite).
- Availability collection: manual interviewer time-slot entry in MVP; OAuth Google Calendar / Microsoft Graph free-busy sync and automatic video link generation in Phase 4.
- Candidate self-scheduling link (signed expiring token) respecting timezone conversion, buffer times, and daily caps.
- Reschedule/cancel workflows with automated ICS calendar invite generation and email notifications.

### 3.12 Interview Feedback (`FEED`)
- Role-specific structured scorecards linked to the job's evaluation rubric (1–4 or 1–5 scale, competency ratings, recommendation enum: `strong_no`, `no`, `yes`, `strong_yes`, evidence notes).
- **Anti-bias blind feedback mode:** Optionally hides other interviewers' scores until the current interviewer submits their own.
- Automated reminders for overdue scorecards.
- **AI Scorecard Synthesis:** Summarizes consensus, divergence points, and unresolved risks across all submitted panel feedback.

### 3.13 AI Recruitment Copilot (`COPILOT`)
- Persistent contextual slide-over drawer + full-page workspace chat accessible throughout the app (scoped automatically to active org, plus optional current job/candidate context).
- Powered by a **LangGraph tool-calling supervisor agent** with strict RBAC inheritance (can only read/act on records the requesting user is authorized to access).
- Capabilities: natural-language talent search, side-by-side candidate comparison, rubric critique, pipeline bottleneck analysis, drafting emails/interview questions/rejection notes, preparing hiring-manager digests.
- **Mandatory HITL Approval Cards:** Any mutating external action (send email, move stage, reject candidate, cancel interview) pauses execution using LangGraph `interrupt()` and renders a diff/preview card requiring explicit user confirmation.
- Grounded citations linking directly to candidate profiles, jobs, or metrics.

### 3.14 Email Automation (`EMAIL`)
- Reusable, versioned email templates with safe variable interpolation (`{{candidate_first_name}}`, `{{job_title}}`, `{{scheduling_link}}`, etc.) and live preview.
- AI-assisted drafting & personalization per candidate while enforcing brand tone and compliance disclaimers.
- Trigger-based automation rules (e.g., on application received → confirmation; on stage enter → draft invite; on scorecard overdue 24h → interviewer nudge).
- Sending controls: **draft-only**, **require approval**, or **auto-send** (restricted to safe transactional templates unless admin explicitly enables).
- Delivery tracking via provider webhooks (sent, delivered, bounced, opened, complained, unsubscribed), suppression list, and per-tenant domain verification (SPF/DKIM readiness).

### 3.15 Analytics & Reports (`ANLYT`)
- Pre-aggregated metrics refreshed via scheduled Celery rollups (never heavy unindexed queries on live operational tables at scale).
- Core reports: Funnel conversion rates (stage-to-stage), Time-to-hire & Time-in-stage, Source effectiveness, Recruiter/Hiring Manager SLA & scorecard latency, Interview-to-offer ratio, AI screening volume & human-agreement rate (override tracking).
- Filters by date range, department, job, location, recruiter, source.
- Export to CSV / PDF snapshot (async job for large exports).
- AI-generated executive digest summarizing notable trends and anomalies with backing numbers.

### 3.16 Admin Management (`ADMIN`)
- Organization settings: branding, timezone, retention policies (GDPR auto-purge schedules), bias/compliance guardrails.
- User & RBAC management: invite, suspend, assign roles, view active sessions, enforce MFA/SSO (Enterprise).
- Pipeline & scorecard template administration.
- Email provider/domain settings, API keys & webhook endpoints (future phase).
- Plan, usage metering, and quota controls (resumes parsed/mo, AI tokens/mo, active seats, active jobs, storage GB) with billing-ready hooks (Stripe integration in Phase 5).

### 3.17 AI Agent Monitoring (`AIOPS`)
- Dedicated observability console for admins and platform operators:
  - Live and historical agent run log (graph name, status, trigger, user/tenant, latency p50/p95, token input/output, estimated USD cost, retry count).
  - Step-by-step LangGraph execution trace viewer (sanitized prompts/outputs with PII redaction toggle).
  - Human-in-the-loop queue health (pending approvals, rejection/edit rate on AI drafts).
  - Failure & dead-letter inspector with safe replay controls.
  - Per-tenant AI budget caps, throttle alerts, and **prompt/model version registry** tracking which model + prompt hash generated each decision.
  - Quality/calibration metrics: AI score distribution drift, human override rate per job.

### 3.18 Multi-Tenant Security (`SEC`)
- Strict logical tenant isolation enforced at **four independent layers**:
  1. Auth token / request context resolution.
  2. Application service & repository query scoping.
  3. **PostgreSQL Row-Level Security (RLS)** on every tenant-owned table via `SET LOCAL app.current_tenant_id`.
  4. Vector retrieval & object storage key prefix isolation (`tenants/{org_id}/...`).
- Encryption in transit (TLS 1.2+) and at rest (DB encryption, S3 SSE, envelope-encrypted secrets/OAuth tokens).
- Comprehensive immutable audit log for security-sensitive reads/exports and all mutations.
- Data privacy: GDPR/CCPA data export, retention expiration jobs, right-to-be-forgotten deletion/anonymization, and prompt-injection defenses on untrusted resume text.

---

## 4. Non-Functional Requirements (NFRs)

| Category | Target Specification |
| :--- | :--- |
| **Performance** | Standard REST API p95 < 250 ms; dashboard load < 1.5 s; hybrid candidate search < 800 ms (up to 100k resumes/tenant); single resume parse+embed < 15 s p95. |
| **Scalability** | Stateless API & Next.js tiers horizontally scalable; Celery workers auto-scaled by queue depth; target 500 concurrent active tenants, 500-resume bulk batch without blocking interactive API traffic. |
| **Availability** | 99.9% monthly uptime target for core ATS APIs; graceful degradation if Gemini API is throttled/unavailable (jobs queue and retry cleanly; manual ATS workflows keep working). |
| **Security & Compliance** | OWASP Top 10 controls, SOC 2 Type II-ready auditability, GDPR export/erasure readiness, zero cross-tenant leakage verified by automated integration tests. |
| **AI Fairness & Governance** | Human-in-the-loop defaults for rejection/offers; EU AI Act high-risk HR recruitment readiness (explainability logs, model version pinning, human oversight controls, bias audit hooks). |
| **Cost Control** | Model tiering (Flash for extraction/classification, Pro for reasoning/copilot), semantic/hash caching for duplicate parses, hard per-tenant monthly quotas. |
| **Accessibility** | WCAG 2.1 AA baseline on recruiter web app and candidate portals. |

---

## 5. Key Assumptions & Out-of-Scope (v1)

### Assumptions
- English is the primary v1 UI language; schema and Gemini prompts will stay UTF-8/i18n-friendly for future locales.
- Gemini API keys are managed server-side centrally per environment (optional Enterprise BYO-key support later).
- Candidate portal uses signed magic links rather than mandatory candidate accounts in v1.

### Explicitly Out of Scope (Initial Commercial Release)
- Full HRIS, payroll, background check execution, or e-signature legal offer management (expose webhook/integration hooks instead).
- Automated outbound LinkedIn/social scraping (compliance/ToS risk).
- Live real-time voice/video AI interviewing (v1 focuses on async text screening + interview transcript analysis).
- Autonomous hiring/rejection decisions without human policy approval.
- Native mobile apps (responsive web app first).

---

## 6. Success Metrics (KPIs)

| Metric | Target |
| :--- | :--- |
| Time from bulk upload (100 PDFs) to ranked shortlist | < 5 minutes |
| Resume structured field extraction accuracy (name/email/exp/skills) | >= 95% F1 on internal gold eval set |
| Recruiter agreement with AI shortlist top-10 (no negative override) | >= 80% |
| Average AI token cost per parsed + matched resume | < \$0.02 USD (tracked via AIOPS) |
| Cross-tenant security test failures | 0 |
| Time-to-first-value (new org signup → first ranked shortlist) | < 15 minutes |

---

## 7. Cross-Document References

- [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) — System architecture, module boundaries, infra, data flows.
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — PostgreSQL + pgvector DDL blueprint, RLS policies, indexing.
- [AI_AGENT_ARCHITECTURE.md](./AI_AGENT_ARCHITECTURE.md) — LangGraph graphs, Gemini routing, guardrails, HITL, monitoring.
- [API_SPECIFICATION.md](./API_SPECIFICATION.md) — REST & SSE endpoints, auth contracts, error schema.
- [UI_UX_SCREEN_MAP.md](./UI_UX_SCREEN_MAP.md) — Routes, layouts, component hierarchy, core user flows.
- [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) — Phased implementation plan, dependencies, risks, testing strategy.
