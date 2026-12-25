# TalentFlow AI — API Specification Blueprint

**Document Version:** 1.0 (Planning Baseline)  
**Style:** RESTful JSON + Server-Sent Events (SSE)  
**Base URL:** `/api/v1`  
**Contract Source of Truth:** FastAPI OpenAPI 3.1 (`/openapi.json`) → generated TypeScript client

---

## 1. Global Conventions

### 1.1 Authentication & Tenant Headers
- **Authenticated App Routes:** `Authorization: Bearer <jwt_access_token>` (15-min TTL) + HttpOnly rotated refresh cookie (`tf_refresh`). Active `org_id` and `role` are encoded in the verified JWT; switching org calls `POST /auth/switch-org` to mint a newly scoped token.
- **Candidate Portal Routes (`/portal/*`):** No user session required; scoped via signed/hashed URL token (`X-Portal-Token` header or path parameter) with strict expiration and rate limits.
- **Webhook Routes (`/webhooks/*`):** Verified via provider HMAC signature + timestamp replay window.

### 1.2 Pagination, Filtering & Sorting
- **Cursor pagination** (default for high-volume lists): `?limit=25&cursor=<opaque>` returning `{ "data": [...], "next_cursor": "...", "has_more": true }`.
- **Offset pagination** (optional for small admin tables): `?page=1&page_size=25`.
- **Sorting:** `?sort=-latest_match_score,created_at` (explicit allowlist per endpoint).
- **Idempotency:** Support `Idempotency-Key` header on mutating/side-effectful endpoints (bulk batch start, email send, booking confirmation).

### 1.3 Standard Error Envelope (RFC 9457 Problem Details)
```json
{
  "type": "https://talentflow.ai/errors/quota-exceeded",
  "title": "Monthly Resume Quota Exceeded",
  "status": 429,
  "detail": "Your organization has used 500 of 500 monthly resume parses.",
  "code": "QUOTA_RESUMES_EXCEEDED",
  "request_id": "req_01J...",
  "errors": []
}
```
Common status codes: `400` Validation/Business rule, `401` Unauthenticated/Expired token, `403` Forbidden (RBAC / blind-mode / tenant mismatch), `404` Not found (also returned for cross-tenant IDs to prevent enumeration), `409` Conflict (duplicate email / stale booking slot), `422` Schema validation, `429` Rate limit / AI quota exceeded, `503` Upstream dependency degraded.

### 1.4 Rate Limiting (Redis Token Bucket)
| Tier | Limit |
| :--- | :--- |
| Standard Auth API | 120 req/min per user |
| Auth Login / Register / Reset | 10 req/min per IP + email |
| Candidate Portal Messages | 20 req/min per session token |
| Bulk Presign / AI Triggers | Bounded by per-tenant quota & concurrency semaphore |
| Copilot Streaming | 15 req/min per user |

---

## 2. Role-Based Access Control (RBAC) Matrix Summary

| Capability | `owner` | `admin` | `recruiter` | `hiring_manager` | `interviewer` | `viewer` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Org settings, billing, AI budgets | RW | RW | — | — | — | — |
| Users, invites, roles | RW | RW | — | — | — | — |
| Jobs & rubrics | RW | RW | RW | RW (assigned) | R (assigned) | R |
| Candidates & bulk upload | RW | RW | RW | R (assigned jobs) | R (interview only) | R (no raw PII export) |
| Pipeline stage moves | RW | RW | RW | RW (assigned) | — | — |
| AI screening manage | RW | RW | RW | R | — | — |
| Interviews & scorecards | RW | RW | RW | RW | Submit own | R (summary) |
| Email send / rules | RW | RW | RW (send gated) | Draft only | — | — |
| Copilot read / HITL actions | RW | RW | RW | RW (scoped) | Read (scoped) | Read (scoped) |
| Analytics & exports | RW | RW | R | R (assigned) | — | R |
| AI Agent Monitoring (`AIOPS`) | RW | RW | — | — | — | — |
| Audit logs & GDPR erasure | RW | RW | — | — | — | — |

---

## 3. Endpoint Catalog

### 3.1 Auth & Organization Onboarding (`/auth`, `/orgs`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Create user account + initial org (optional) | Public |
| `POST` | `/auth/login` | Authenticate, issue JWT + refresh cookie | Public |
| `POST` | `/auth/refresh` | Rotate refresh token cookie, return new JWT | Refresh Cookie |
| `POST` | `/auth/logout` | Revoke current refresh token family | Authenticated |
| `POST` | `/auth/verify-email` | Verify email via token | Public |
| `POST` | `/auth/forgot-password` | Send reset link (always 200 to prevent enum) | Public |
| `POST` | `/auth/reset-password` | Reset password with valid token | Public |
| `POST` | `/auth/mfa/enroll` | Generate TOTP secret + QR URI | Authenticated |
| `POST` | `/auth/mfa/verify` | Confirm MFA enrollment or login challenge | Authenticated |
| `GET` | `/auth/me` | Current user profile + org memberships | Authenticated |
| `POST` | `/auth/switch-org` | Switch active tenant context (`org_id`) | Member |
| `POST` | `/orgs/onboarding` | Complete org setup wizard (slug, timezone, defaults, team invites) | `owner` |
| `GET` | `/orgs/current` | Get org settings, branding, quota usage | Member |
| `PATCH` | `/orgs/current` | Update org profile, guardrails, retention, blind feedback | `owner`, `admin` |
| `GET` | `/orgs/members` | List org members & pending invites | `owner`, `admin`, `recruiter` |
| `POST` | `/orgs/invitations` | Invite member with role | `owner`, `admin` |
| `POST` | `/orgs/invitations/accept` | Accept invitation token | Public / Auth |
| `PATCH` | `/orgs/members/{id}` | Update member role / status | `owner`, `admin` |
| `DELETE` | `/orgs/members/{id}` | Remove/suspend member | `owner`, `admin` |

### 3.2 Dashboard (`/dashboard`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/dashboard/summary` | Role-aware KPIs, stage distribution, pending HITL approvals, today's interviews, stalled jobs | Member |
| `GET` | `/dashboard/action-items` | High-match unreviewed applicants, overdue scorecards, failed uploads | Member |

### 3.3 Jobs, Rubrics & AI JD Generator (`/jobs`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/jobs` | List/filter jobs (status, dept, owner, search) | Member (scoped) |
| `POST` | `/jobs` | Create job requisition (with default pipeline stages) | `owner`, `admin`, `recruiter`, `hiring_manager` |
| `GET` | `/jobs/{id}` | Get job details, active rubric, team, stats | Member (scoped) |
| `PATCH` | `/jobs/{id}` | Update job fields or status lifecycle | `owner`, `admin`, `recruiter`, `hiring_manager` |
| `DELETE` | `/jobs/{id}` | Soft-delete/archive job | `owner`, `admin` |
| `GET` | `/jobs/{id}/rubrics` | List rubric version history | Member |
| `POST` | `/jobs/{id}/rubrics` | Create new rubric version (optional `?rescore=true`) | `owner`, `admin`, `recruiter`, `hiring_manager` |
| `GET` | `/jobs/{id}/stages` | List ordered pipeline stages | Member |
| `PUT` | `/jobs/{id}/stages` | Replace/reorder pipeline stages & gate rules | `owner`, `admin`, `recruiter` |
| `POST` | `/jobs/ai/generate-jd` | Run `jd_generator_graph` → draft JD, rubric & bias flags | `owner`, `admin`, `recruiter`, `hiring_manager` |
| `POST` | `/jobs/ai/refine-jd` | Conversational refinement of draft JD preserving edit history | `owner`, `admin`, `recruiter`, `hiring_manager` |
| `POST` | `/jobs/{id}/rescore-all` | Enqueue `candidate_matching_graph` for active applicants | `owner`, `admin`, `recruiter` |

### 3.4 Resume Upload, Parsing & Bulk Processing (`/resumes`, `/batches`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `POST` | `/resumes/presign` | Single resume upload presigned PUT URL | `owner`, `admin`, `recruiter` |
| `POST` | `/resumes/commit` | Confirm upload & enqueue `resume_parser_graph` | `owner`, `admin`, `recruiter` |
| `GET` | `/resumes/{id}/download-url` | Short-lived presigned GET URL (audit logged) | Scoped Member |
| `POST` | `/batches/presign` | Create bulk batch (files or ZIP) + presigned PUT URLs (max 500) | `owner`, `admin`, `recruiter` |
| `POST` | `/batches/{id}/start` | Validate uploads & fan-out Celery parsing tasks (`202 Accepted`) | `owner`, `admin`, `recruiter` |
| `GET` | `/batches` | List bulk upload batches & status summaries | `owner`, `admin`, `recruiter` |
| `GET` | `/batches/{id}` | Batch detail + paginated per-file `upload_items` | `owner`, `admin`, `recruiter` |
| `POST` | `/batches/{id}/retry-failed` | Re-enqueue only failed items in batch | `owner`, `admin`, `recruiter` |
| `GET` | `/batches/{id}/events` | **SSE stream** of live file progress events | `owner`, `admin`, `recruiter` |

*Sample SSE Event (`batches/{id}/events`):*
```text
event: item_updated
data: {"item_id":"...","status":"matching","candidate_id":"...","progress":{"completed":42,"total":100,"failed":1}}
```

### 3.5 Candidates & Hybrid Search (`/candidates`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/candidates` | Faceted search (skills, exp, location, stage, score, tags) | Scoped Member |
| `POST` | `/candidates/semantic-search` | Natural-language hybrid search (`pgvector` + `pg_trgm` + filters) | Scoped Member |
| `POST` | `/candidates` | Manual candidate creation | `owner`, `admin`, `recruiter` |
| `GET` | `/candidates/{id}` | Full candidate profile, parsed resume, applications, scores | Scoped Member |
| `PATCH` | `/candidates/{id}` | Edit profile fields, tags, consent status | `owner`, `admin`, `recruiter` |
| `GET` | `/candidates/duplicates` | List flagged candidate duplicate pairs | `owner`, `admin`, `recruiter` |
| `POST` | `/candidates/merge` | Merge duplicate candidate records safely | `owner`, `admin`, `recruiter` |
| `GET` | `/candidates/{id}/notes` | List team notes (visibility filtered) | Scoped Member |
| `POST` | `/candidates/{id}/notes` | Add note with `@mentions` | Scoped Member |
| `POST` | `/candidates/{id}/gdpr-export` | Enqueue candidate data export bundle | `owner`, `admin` |
| `POST` | `/candidates/{id}/anonymize` | Execute GDPR right-to-be-forgotten erasure | `owner`, `admin` |

### 3.6 Pipeline, Applications & AI Matching (`/applications`, `/matches`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/jobs/{id}/board` | Kanban board payload grouped by stage (cursor per lane) | Scoped Member |
| `POST` | `/applications` | Attach candidate to job | `owner`, `admin`, `recruiter` |
| `GET` | `/applications/{id}` | Application detail + transition timeline + match history | Scoped Member |
| `POST` | `/applications/{id}/transition` | Move stage (enforces stage-gate rules + reason) | `owner`, `admin`, `recruiter`, `hiring_manager` |
| `POST` | `/applications/bulk-action` | Bulk move stage / tag / trigger match / draft email | `owner`, `admin`, `recruiter` |
| `GET` | `/applications/{id}/match` | Latest rubric match breakdown + verified evidence spans | Scoped Member |
| `POST` | `/applications/{id}/match/run` | Re-run `candidate_matching_graph` asynchronously | `owner`, `admin`, `recruiter` |
| `POST` | `/matches/{id}/override` | Human fit-tier override + mandatory reason | `owner`, `admin`, `recruiter`, `hiring_manager` |

### 3.7 AI Screening Assistant (`/screening`, `/portal/screening`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/jobs/{id}/screening-campaigns` | List screening configs for job | Scoped Member |
| `POST` | `/jobs/{id}/screening-campaigns` | Create/update screening campaign & questions | `owner`, `admin`, `recruiter` |
| `POST` | `/applications/{id}/screening/invite` | Create session + generate magic link (optional email draft) | `owner`, `admin`, `recruiter` |
| `GET` | `/screening/sessions/{id}` | View transcript, scores, flags, recommended action | Scoped Member |
| `POST` | `/screening/sessions/{id}/transcript-eval` | Evaluate recruiter phone-screen notes/transcript | `owner`, `admin`, `recruiter` |
| `POST` | `/screening/sessions/{id}/resolve-escalation` | Handle candidate escalation to human | `owner`, `admin`, `recruiter` |
| `GET` | `/portal/screening/{token}` | Load candidate-facing session state & AI disclosure | Candidate Token |
| `POST` | `/portal/screening/{token}/messages` | Submit candidate answer; returns adaptive next turn or completion | Candidate Token |
| `POST` | `/portal/screening/{token}/escalate` | Candidate requests human recruiter takeover | Candidate Token |

### 3.8 Interviews & Feedback (`/interviews`, `/feedback`, `/portal/booking`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/interviews` | List/calendar view filtered by date, job, interviewer | Scoped Member |
| `POST` | `/interviews` | Schedule interview or create pending slot invite | `owner`, `admin`, `recruiter` |
| `PATCH` | `/interviews/{id}` | Reschedule, update panelists, cancel (sends ICS update) | `owner`, `admin`, `recruiter` |
| `POST` | `/interviews/{id}/slots` | Publish available candidate self-booking slots | `owner`, `admin`, `recruiter` |
| `GET` | `/portal/booking/{token}` | Candidate views available slots (timezone-aware) | Candidate Token |
| `POST` | `/portal/booking/{token}/confirm` | Atomic slot lock & ICS confirmation email | Candidate Token |
| `GET` | `/interviews/{id}/feedback` | Fetch scorecards (enforces blind-mode hiding until own submitted) | Scoped Member |
| `PUT` | `/interviews/{id}/feedback/me` | Save draft or submit interviewer scorecard | Assigned Interviewer |
| `GET` | `/applications/{id}/feedback-synthesis` | Fetch or trigger AI panel feedback synthesis | `owner`, `admin`, `recruiter`, `hiring_manager` |

### 3.9 AI Recruitment Copilot & HITL Approvals (`/copilot`, `/approvals`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/copilot/threads` | List user's Copilot conversation threads | Member |
| `POST` | `/copilot/threads` | Create new thread with optional `{context_type, context_id}` | Member |
| `GET` | `/copilot/threads/{id}` | Get message history + pending approvals | Thread Owner |
| `POST` | `/copilot/threads/{id}/messages` | Send prompt; **SSE stream** of tokens, tool steps, citations, HITL interrupts | Thread Owner |
| `GET` | `/approvals` | List HITL pending/resolved approvals | Scoped Member / Admin |
| `POST` | `/approvals/{id}/resolve` | Approve, modify payload, or reject; resumes LangGraph `interrupt()` | Authorized Role |

### 3.10 Email Automation (`/emails`, `/webhooks/email`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/email-templates` | List versioned templates | `owner`, `admin`, `recruiter` |
| `POST` | `/email-templates` | Create template with variable validation | `owner`, `admin`, `recruiter` |
| `POST` | `/email-templates/preview` | Render safe preview with sample context | `owner`, `admin`, `recruiter` |
| `GET` | `/email-rules` | List stage/event automation rules | `owner`, `admin`, `recruiter` |
| `POST` | `/email-rules` | Create/update automation rule | `owner`, `admin` |
| `POST` | `/emails/ai-draft` | Run `email_composer_graph` to draft personalized email | `owner`, `admin`, `recruiter` |
| `GET` | `/emails` | List drafts, awaiting approval, sent/bounced history | `owner`, `admin`, `recruiter` |
| `POST` | `/emails/{id}/send` | Queue draft for sending (enforces suppression check & idempotency) | `owner`, `admin`, `recruiter` |
| `POST` | `/webhooks/email/{provider}` | Ingest delivered/opened/bounced/complained events | Signed Webhook |

### 3.11 Analytics & Reports (`/analytics`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/analytics/funnel` | Stage conversion & time-in-stage from rollup tables | `owner`, `admin`, `recruiter`, `hiring_manager`, `viewer` |
| `GET` | `/analytics/sources` | Candidate volume, match quality & hire rate by source | Same |
| `GET` | `/analytics/sla` | Time-to-review, scorecard latency, interviewer load | Same |
| `GET` | `/analytics/ai-impact` | Screening volume, human override agreement rate | Same |
| `POST` | `/analytics/digest` | Generate AI executive narrative digest | `owner`, `admin`, `recruiter`, `hiring_manager` |
| `POST` | `/analytics/exports` | Enqueue async CSV/PDF export job | `owner`, `admin`, `recruiter` |
| `GET` | `/analytics/exports/{id}` | Poll export status & download presigned URL | Requester / Admin |

### 3.12 AI Agent Monitoring, Audit & Health (`/ai-ops`, `/audit`, `/health`)
| Method | Path | Description | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/ai-ops/overview` | Latency p50/p95, failure rate, token & USD spend, budget burn | `owner`, `admin` |
| `GET` | `/ai-ops/runs` | Filterable list of `ai_agent_runs` | `owner`, `admin` |
| `GET` | `/ai-ops/runs/{id}` | Run detail + redacted `ai_agent_steps` trace | `owner`, `admin` |
| `POST` | `/ai-ops/runs/{id}/replay` | Safely replay failed idempotent run | `owner`, `admin` |
| `GET` | `/ai-ops/prompts` | List `ai_prompt_versions` registry | `owner`, `admin` |
| `PATCH` | `/ai-ops/settings` | Update tenant AI budget caps, feature kill switches | `owner`, `admin` |
| `GET` | `/audit-logs` | Filterable immutable audit trail | `owner`, `admin` |
| `GET` | `/health/live` | Liveness probe (process up) | Public |
| `GET` | `/health/ready` | Readiness probe (DB, Redis, S3 reachable) | Public / Internal |
