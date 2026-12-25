# TalentFlow AI — Database Schema Blueprint

**Document Version:** 1.0 (Planning Baseline)  
**Engine:** PostgreSQL 16+  
**Required Extensions:** `pgcrypto`, `vector` (`pgvector`), `pg_trgm`, `citext`  
**ORM / Migrations:** SQLAlchemy 2.0 (async) + Alembic

---

## 1. Schema Conventions & Multi-Tenant Design

1. **Primary Keys:** UUIDv7 (preferred for B-tree locality, generated in Python) or `gen_random_uuid()` UUIDv4.
2. **Tenant Column:** Every tenant-owned table includes `org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`.
3. **Composite Foreign Keys:** Where practical, enforce `(org_id, id)` unique constraints on parent tables and composite FKs `(org_id, parent_id)` on children to make cross-tenant joins physically impossible at the DB level.
4. **Timestamps:** `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` (maintained by trigger or SQLAlchemy). Soft deletes use `deleted_at TIMESTAMPTZ NULL` on core business entities (`jobs`, `candidates`, `applications`).
5. **Enumerations:** Use `TEXT` + `CHECK (...)` constraints instead of PostgreSQL `ENUM` types to keep zero-downtime Alembic migrations painless.
6. **Vector Dimensions:** Default embedding column is `vector(768)` (configurable via Alembic/env if standardized on 1536). Always store `embedding_model TEXT` alongside embeddings so re-embedding migrations can run incrementally.
7. **PgBouncer Compatibility:** RLS uses `set_config('app.current_tenant_id', ..., true)` (`is_local = true`), safe with transaction-level pooling.

### Mandatory Row-Level Security (RLS) Template
The application runs under a dedicated non-superuser role (`talentflow_app`) that **does not** have `BYPASSRLS`.

```sql
ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <table_name> FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_policy ON <table_name>
    USING (org_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (org_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

*Exception:* Global identity tables (`users`, `refresh_tokens` lookup by hash, `prompt_versions` when global defaults, `plans`) are accessed via explicit auth/platform service boundaries; organization-scoped queries strictly apply RLS.

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    organizations ||--o{ memberships : has
    users ||--o{ memberships : belongs_to
    organizations ||--o{ jobs : owns
    jobs ||--o{ job_rubrics : versions
    jobs ||--o{ pipeline_stages : defines
    organizations ||--o{ candidates : owns
    candidates ||--o{ resume_versions : uploads
    resume_versions ||--o| candidate_embeddings : embeds
    organizations ||--o{ upload_batches : tracks
    upload_batches ||--o{ upload_items : contains
    jobs ||--o{ applications : receives
    candidates ||--o{ applications : submits
    pipeline_stages ||--o{ applications : current_stage
    applications ||--o{ stage_transitions : records
    applications ||--o{ match_scores : scored_by
    applications ||--o{ screening_sessions : screened_via
    applications ||--o{ interviews : schedules
    interviews ||--o{ interview_feedback : collects
    organizations ||--o{ copilot_threads : owns
    copilot_threads ||--o{ copilot_messages : contains
    organizations ||--o{ email_messages : sends
    organizations ||--o{ ai_agent_runs : monitors
    ai_agent_runs ||--o{ ai_agent_steps : traces
    organizations ||--o{ audit_logs : audits
```

---

## 3. Domain Tables Specification

### 3.1 Identity, Organizations & Billing

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `users` | `id`, `email CITEXT UNIQUE`, `password_hash`, `full_name`, `avatar_url`, `email_verified_at`, `mfa_enabled`, `mfa_secret_enc`, `is_platform_admin`, `last_login_at`, `status` | Global table. Argon2id hash; `mfa_secret_enc` AES-GCM encrypted. |
| `organizations` | `id`, `name`, `slug UNIQUE`, `logo_url`, `timezone`, `default_locale`, `plan_code`, `data_retention_days`, `settings_jsonb`, `ai_budget_usd_monthly`, `status`, `deleted_at` | Root tenant entity. `settings_jsonb` stores bias guardrails, blind feedback default, auto-send rules. |
| `memberships` | `id`, `org_id`, `user_id`, `role CHECK (owner, admin, recruiter, hiring_manager, interviewer, viewer)`, `department`, `status`, `invited_by`, `joined_at` | `UNIQUE (org_id, user_id)`. RLS enabled. |
| `invitations` | `id`, `org_id`, `email CITEXT`, `role`, `token_hash UNIQUE`, `invited_by`, `expires_at`, `accepted_at` | RLS enabled. Store SHA-256 hash of invite token only. |
| `refresh_tokens` | `id`, `user_id`, `active_org_id`, `token_hash UNIQUE`, `family_id`, `user_agent`, `ip_inet`, `expires_at`, `revoked_at` | Token rotation family detects replay attacks and revokes the entire family. |
| `api_keys` *(Phase 5)* | `id`, `org_id`, `name`, `key_prefix`, `key_hash UNIQUE`, `scopes JSONB`, `expires_at`, `revoked_at` | Future public API / webhook automation. |
| `tenant_quotas` | `org_id PK`, `max_seats`, `max_active_jobs`, `max_resumes_monthly`, `max_ai_tokens_monthly`, `max_storage_bytes`, `current_period_start`, `current_period_end` | RLS enabled. Enforced in service layer before upload/AI dispatch. |
| `usage_counters` | `id`, `org_id`, `period_month DATE`, `metric_key`, `value BIGINT` | `UNIQUE (org_id, period_month, metric_key)`. Atomic `INSERT ... ON CONFLICT DO UPDATE` metering. |

### 3.2 Jobs, Rubrics & Pipeline Templates

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `jobs` | `id`, `org_id`, `req_code`, `title`, `department`, `location_text`, `remote_mode`, `employment_type`, `seniority`, `salary_min`, `salary_max`, `salary_currency`, `headcount`, `status`, `description_md`, `summary`, `requirements_jsonb`, `active_rubric_id`, `hiring_manager_id`, `owner_recruiter_id`, `public_slug`, `published_at`, `closed_at`, `deleted_at` | `UNIQUE (org_id, id)`. Partial index `(org_id, status) WHERE deleted_at IS NULL`. `GIN` trigram index on `title`. |
| `job_team_members` | `id`, `org_id`, `job_id`, `user_id`, `team_role CHECK (recruiter, hiring_manager, interviewer, coordinator)` | `UNIQUE (org_id, job_id, user_id)`. Controls scoped job visibility for interviewers/HMs. |
| `job_rubrics` | `id`, `org_id`, `job_id`, `version INT`, `criteria_jsonb`, `must_haves_jsonb`, `preferred_skills TEXT[]`, `min_years_exp NUMERIC(4,1)`, `education_reqs JSONB`, `embedding vector(768)`, `embedding_model`, `created_by`, `created_at` | `UNIQUE (org_id, job_id, version)`. Immutable once referenced by `match_scores` for audit reproducibility. |
| `pipeline_stages` | `id`, `org_id`, `job_id NULL` (null = org default template), `name`, `slug`, `stage_type CHECK (sourcing, applied, screening, review, interview, offer, hired, rejected, withdrawn)`, `position INT`, `gate_rules_jsonb`, `auto_actions_jsonb`, `is_terminal BOOL` | `UNIQUE (org_id, COALESCE(job_id, ...), slug)`. `gate_rules_jsonb` holds required scorecards / rejection reason flags. |

### 3.3 Candidates, Resumes, Embeddings & Bulk Upload

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `candidates` | `id`, `org_id`, `primary_email CITEXT`, `email_hash TEXT`, `phone`, `full_name`, `location_text`, `timezone`, `current_title`, `current_company`, `years_experience NUMERIC(4,1)`, `normalized_skills TEXT[]`, `links_jsonb`, `source`, `tags TEXT[]`, `consent_status`, `anonymized_at`, `merged_into_id NULL`, `search_tsv TSVECTOR`, `deleted_at` | `UNIQUE (org_id, id)`. `GIN` on `normalized_skills`, `tags`, `search_tsv`; `GIN (full_name gin_trgm_ops)`; partial index on `(org_id, email_hash) WHERE deleted_at IS NULL AND merged_into_id IS NULL`. |
| `resume_versions` | `id`, `org_id`, `candidate_id`, `file_name`, `mime_type`, `file_size_bytes`, `sha256_hash`, `storage_key`, `raw_text`, `parsed_jsonb`, `confidence_jsonb`, `extraction_method CHECK (native, ocr, hybrid, manual)`, `parse_status`, `parser_version`, `is_current BOOL`, `created_at` | `UNIQUE (org_id, candidate_id, sha256_hash)` or soft dedup check. `storage_key` enforces `tenants/{org_id}/resumes/...`. |
| `candidate_embeddings` | `id`, `org_id`, `candidate_id`, `resume_version_id`, `chunk_type CHECK (full_summary, experience, skills)`, `content_text`, `embedding vector(768)`, `embedding_model`, `created_at` | **HNSW index:** `CREATE INDEX idx_cand_emb_hnsw ON candidate_embeddings USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);` — always filter by `org_id`! *(Note: evaluate partitioning or iterative scan tuning when total vectors > 1M.)* |
| `candidate_duplicates` | `id`, `org_id`, `candidate_id_a`, `candidate_id_b`, `match_reason`, `similarity_score NUMERIC(4,3)`, `status CHECK (open, merged, dismissed)`, `resolved_by`, `resolved_at` | Tracks suspected duplicates from bulk/single parsing. |
| `candidate_notes` | `id`, `org_id`, `candidate_id`, `application_id NULL`, `author_id`, `body_md`, `mentions_jsonb`, `visibility CHECK (team, hiring_only, private)`, `created_at` | RLS enabled. |
| `upload_batches` | `id`, `org_id`, `job_id NULL`, `created_by`, `source_type CHECK (files, zip)`, `total_count INT`, `completed_count INT`, `failed_count INT`, `duplicate_count INT`, `status`, `started_at`, `finished_at` | Drives bulk progress UI & SSE reconciliation. |
| `upload_items` | `id`, `org_id`, `batch_id`, `file_name`, `storage_key`, `file_size_bytes`, `status`, `candidate_id NULL`, `application_id NULL`, `error_code NULL`, `error_message NULL`, `retry_count INT`, `celery_task_id`, `updated_at` | Index `(org_id, batch_id, status)`. Partial retries target failed rows cleanly. |

### 3.4 Applications, Pipeline History & AI Matching

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `applications` | `id`, `org_id`, `job_id`, `candidate_id`, `current_stage_id`, `status CHECK (active, hired, rejected, withdrawn)`, `source`, `rejection_reason_code`, `rejection_note`, `latest_match_score NUMERIC(5,2)`, `latest_match_tier CHECK (strong, good, partial, weak)`, `assigned_recruiter_id`, `applied_at`, `stage_entered_at`, `closed_at`, `deleted_at` | `UNIQUE (org_id, job_id, candidate_id) WHERE deleted_at IS NULL`. Board index: `(org_id, job_id, current_stage_id, latest_match_score DESC)`. |
| `stage_transitions` | `id`, `org_id`, `application_id`, `from_stage_id NULL`, `to_stage_id`, `actor_type CHECK (user, agent, system, candidate)`, `actor_id NULL`, `agent_run_id NULL`, `reason`, `metadata_jsonb`, `created_at` | Append-only history for funnel time-in-stage analytics & compliance audits. |
| `match_scores` | `id`, `org_id`, `application_id`, `job_id`, `rubric_id`, `resume_version_id`, `overall_score NUMERIC(5,2)`, `semantic_score NUMERIC(5,2)`, `lexical_score NUMERIC(5,2)`, `rubric_score NUMERIC(5,2)`, `hard_constraints_jsonb`, `criteria_breakdown_jsonb`, `strengths_jsonb`, `gaps_jsonb`, `probe_questions_jsonb`, `evidence_spans_jsonb`, `model_name`, `prompt_version`, `agent_run_id`, `human_override_tier NULL`, `human_override_reason NULL`, `human_override_by NULL`, `is_latest BOOL`, `created_at` | Partial index `(org_id, job_id, overall_score DESC) WHERE is_latest = true`. Preserves full scoring history across rubric versions. |

### 3.5 AI Screening Assistant

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `screening_campaigns` | `id`, `org_id`, `job_id`, `name`, `mode CHECK (async_chat, questionnaire, transcript_eval)`, `questions_jsonb`, `guardrails_jsonb`, `max_turns INT`, `expiry_hours INT`, `is_active BOOL` | Per-job reusable screening setup. |
| `screening_sessions` | `id`, `org_id`, `application_id`, `campaign_id`, `token_hash UNIQUE`, `status CHECK (invited, in_progress, completed, escalated, expired, cancelled)`, `turn_count INT`, `started_at`, `completed_at`, `expires_at`, `summary_jsonb`, `overall_score NUMERIC(5,2)`, `recommended_action CHECK (advance, clarify, hold, review_to_reject)`, `flags_jsonb`, `agent_run_id` | Candidate portal authenticates solely via `token_hash` lookup (narrow server-side scoped RLS context). |
| `screening_messages` | `id`, `org_id`, `session_id`, `role CHECK (assistant, candidate, system)`, `content`, `metadata_jsonb`, `created_at` | Index `(org_id, session_id, created_at)`. |

### 3.6 Interviews & Structured Feedback

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `interview_templates` | `id`, `org_id`, `job_id NULL`, `name`, `duration_minutes INT`, `format CHECK (video, phone, onsite)`, `scorecard_schema_jsonb` | Defines competencies and rating scale per interview type. |
| `interviews` | `id`, `org_id`, `application_id`, `template_id NULL`, `title`, `format`, `meeting_url`, `location_text`, `scheduled_start TIMESTAMPTZ`, `scheduled_end TIMESTAMPTZ`, `timezone`, `status CHECK (pending_slot, scheduled, completed, cancelled, no_show)`, `booking_token_hash UNIQUE NULL`, `external_event_id NULL`, `calendar_provider NULL`, `ics_uid`, `created_by` | Index `(org_id, scheduled_start, status)` for dashboard & reminders. |
| `interview_participants` | `id`, `org_id`, `interview_id`, `user_id`, `role CHECK (lead, panelist, shadow)`, `response_status` | `UNIQUE (org_id, interview_id, user_id)`. |
| `interview_availability_slots` | `id`, `org_id`, `interview_id`, `start_at TIMESTAMPTZ`, `end_at TIMESTAMPTZ`, `is_booked BOOL` | Supports candidate self-scheduling links cleanly with atomic `FOR UPDATE` booking lock. |
| `interview_feedback` | `id`, `org_id`, `interview_id`, `application_id`, `interviewer_id`, `scores_jsonb`, `overall_recommendation CHECK (strong_no, no, yes, strong_yes)`, `strengths_text`, `concerns_text`, `private_notes`, `submitted_at NULL`, `status CHECK (draft, submitted)` | `UNIQUE (org_id, interview_id, interviewer_id)`. Blind mode enforced in API service query before returning peer rows. |
| `feedback_syntheses` | `id`, `org_id`, `application_id`, `summary_md`, `consensus_jsonb`, `divergences_jsonb`, `open_risks_jsonb`, `feedback_count INT`, `agent_run_id`, `created_at` | Cached AI synthesis invalidated when new feedback is submitted. |

### 3.7 Email Automation

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `email_templates` | `id`, `org_id`, `name`, `slug`, `category CHECK (outreach, confirmation, screening_invite, interview_invite, reminder, rejection, offer, custom)`, `subject_tpl`, `body_html_tpl`, `body_text_tpl`, `variables_jsonb`, `version INT`, `is_active BOOL` | `UNIQUE (org_id, slug, version)`. Sanitized Jinja2 sandboxed rendering. |
| `email_automation_rules` | `id`, `org_id`, `job_id NULL`, `trigger_event`, `condition_jsonb`, `template_id`, `send_mode CHECK (draft, require_approval, auto_send)`, `delay_minutes INT`, `is_active BOOL` | Safe default: `require_approval` for rejections/offers. |
| `email_messages` | `id`, `org_id`, `candidate_id NULL`, `application_id NULL`, `template_id NULL`, `rule_id NULL`, `direction CHECK (outbound, inbound)`, `from_addr`, `to_addrs TEXT[]`, `cc_addrs TEXT[]`, `subject`, `body_html`, `body_text`, `status CHECK (draft, awaiting_approval, queued, sent, delivered, bounced, failed, cancelled)`, `idempotency_key UNIQUE`, `provider`, `provider_message_id`, `sent_at`, `opened_at`, `bounced_at`, `error_message`, `created_by`, `agent_run_id` | Tracks drafts, approvals, delivery lifecycle, and webhook events. |
| `email_suppressions` | `id`, `org_id`, `email_hash`, `reason CHECK (unsubscribed, hard_bounce, complaint, manual)`, `created_at` | Checked unconditionally before any outbound send. |

### 3.8 Copilot, HITL Approvals & AI Agent Monitoring

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `copilot_threads` | `id`, `org_id`, `user_id`, `title`, `context_type CHECK (global, job, candidate, application)`, `context_id UUID NULL`, `langgraph_thread_id UNIQUE`, `created_at`, `updated_at` | Index `(org_id, user_id, updated_at DESC)`. |
| `copilot_messages` | `id`, `org_id`, `thread_id`, `role CHECK (user, assistant, tool)`, `content_md`, `citations_jsonb`, `tool_calls_jsonb`, `agent_run_id NULL`, `created_at` | Persists rendered chat history separate from raw LangGraph checkpoints. |
| `hitl_approvals` | `id`, `org_id`, `agent_run_id`, `langgraph_thread_id`, `action_type`, `risk_level CHECK (low, medium, high)`, `payload_preview_jsonb`, `requested_by`, `status CHECK (pending, approved, modified, rejected, expired)`, `decision_by NULL`, `decision_note NULL`, `expires_at`, `resolved_at` | Powers both Copilot approval cards and the Dashboard/AIOps approval queue. |
| `ai_prompt_versions` | `id`, `org_id NULL` (null = platform default), `graph_name`, `node_name`, `version INT`, `prompt_hash`, `system_prompt`, `model_name`, `params_jsonb`, `is_active BOOL`, `created_at` | Immutable version registry enabling prompt regression comparison and rollback. |
| `ai_agent_runs` | `id`, `org_id`, `graph_name`, `trigger_type CHECK (api, celery, schedule, copilot, webhook)`, `user_id NULL`, `entity_type NULL`, `entity_id NULL`, `langgraph_thread_id NULL`, `status CHECK (running, awaiting_approval, completed, failed, cancelled)`, `model_primary`, `prompt_version_ref`, `input_tokens INT`, `output_tokens INT`, `cached_tokens INT`, `estimated_cost_usd NUMERIC(10,6)`, `latency_ms INT`, `retry_count INT`, `error_code NULL`, `error_message NULL`, `started_at`, `finished_at` | Core table for AI Agent Monitoring dashboard. Index `(org_id, started_at DESC)`, `(org_id, graph_name, status)`. |
| `ai_agent_steps` | `id`, `org_id`, `agent_run_id`, `node_name`, `step_order INT`, `status`, `model_name NULL`, `input_tokens INT`, `output_tokens INT`, `latency_ms INT`, `input_redacted_jsonb`, `output_redacted_jsonb`, `error_message NULL`, `created_at` | PII-redacted step traces. Retention policy prunes raw payloads after N days (e.g., 30–90d). |

*(Note: `langgraph-checkpoint-postgres` also manages its internal tables `checkpoints`, `checkpoint_blobs`, `checkpoint_writes`, `checkpoint_migrations` in a dedicated `langgraph` Postgres schema, accessible only to the backend/worker runtime and keyed by `{org_id}:{thread_id}`.)*

### 3.9 Analytics Rollups & Immutable Audit Log

| Table | Key Columns | Indexes / Constraints / Notes |
| :--- | :--- | :--- |
| `analytics_daily_funnel` | `id`, `org_id`, `metric_date DATE`, `job_id NULL`, `department NULL`, `source NULL`, `stage_slug`, `entered_count INT`, `exited_count INT`, `avg_hours_in_stage NUMERIC(8,2)` | `UNIQUE` composite key; populated by hourly/nightly `analytics` Celery task. |
| `analytics_daily_ai_stats` | `id`, `org_id`, `metric_date DATE`, `graph_name`, `run_count INT`, `failure_count INT`, `approval_count INT`, `override_count INT`, `total_tokens BIGINT`, `total_cost_usd NUMERIC(10,4)`, `p95_latency_ms INT` | Powers AIOPS trends & tenant cost charts cheaply. |
| `export_jobs` | `id`, `org_id`, `requested_by`, `export_type`, `filters_jsonb`, `status`, `storage_key NULL`, `expires_at`, `created_at` | Async CSV/PDF reports & GDPR candidate data export bundles. |
| `audit_logs` | `id`, `org_id`, `actor_type CHECK (user, agent, system, api_key)`, `actor_id NULL`, `action`, `resource_type`, `resource_id NULL`, `ip_inet NULL`, `user_agent NULL`, `request_id NULL`, `diff_redacted_jsonb`, `created_at` | **Append-only:** revoke `UPDATE`/`DELETE` from `talentflow_app` DB role! Monthly range partitioning recommended at scale. |

---

## 4. Indexing, Partitioning & Retention Strategy

- **Tenant-leading composite indexes:** Almost all operational indexes start with `org_id` to maximize index locality under RLS.
- **Partial indexes:** Filter `WHERE deleted_at IS NULL` and `WHERE is_latest = true` on `jobs`, `applications`, `match_scores`.
- **Hybrid Search Index Pair:** `candidate_embeddings` (`HNSW vector_cosine_ops`) + `candidates` (`GIN` on `search_tsv` and `normalized_skills`). If an org has millions of rows in the future, upgrade to `pgvector` iterative scans (`hnsw.iterative_scan = relaxed_order`) or per-tenant/hash partitioning.
- **Partitioning Candidates:** `audit_logs`, `ai_agent_steps`, and `analytics_daily_*` should be partitioned monthly by `created_at` / `metric_date` once global row counts exceed ~20M.
- **GDPR Right-to-be-Forgotten:** Dedicated erasure service deletes raw resume objects in S3, hard-deletes `candidate_embeddings` & `resume_versions.raw_text`, nulls PII fields on `candidates`, replaces email with irreversible hash, and records an anonymized entry in `audit_logs`.

---

## 5. Seed & Migration Discipline

- Alembic migrations live under `apps/api/migrations/` with numbered linear revisions.
- CI runs: `alembic upgrade head` → `alembic downgrade base` (or previous revision) → `alembic upgrade head` → schema/model drift check (`alembic check`).
- Seed script populates only non-production dev fixtures (demo org, sample roles, default pipeline templates, default `ai_prompt_versions`).
