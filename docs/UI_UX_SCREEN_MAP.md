# TalentFlow AI — UI/UX Screen Map & Design System

**Document Version:** 1.0 (Planning Baseline)  
**Frontend Stack:** Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Recharts, `@dnd-kit`

---

## 1. Design Principles & Visual Language

- **High-Signal Workspace Density:** Crisp enterprise SaaS feel (inspired by Linear / Attio / modern ATS tools)—clean whitespace, fast keyboard navigation (`Cmd/Ctrl + K`), minimal clutter.
- **Trustworthy, Explainable AI:** AI-generated content, match scores, and recommendations are visually distinct (subtle indigo/violet accent badge + confidence/evidence indicators) and always expose *"Why?"* citations and human override controls.
- **Calm Safety for Destructive/External Actions:** HITL approval cards show exact diffs (recipient, subject, body, stage transition) with clear `Approve`, `Edit`, and `Reject` actions.
- **Responsive & Accessible:** WCAG 2.1 AA contrast, full keyboard support on dialogs/dropdowns/Kanban, light & dark mode via CSS variables (`shadcn/ui` tokens), mobile-friendly candidate portals.

---

## 2. Global App Shell Layout (`src/app/(app)/layout.tsx`)

```text
+------------------------------------------------------------------------+
| [Logo] TalentFlow AI | [Org Switcher] | [Search Cmd+K] | [+New] [🔔] [AI] [Avatar] |
+------------------+-------------------------------------+---------------+
| Sidebar (240px)  | Main Content Area                   | AI Copilot    |
|                  |                                     | Slide-over    |
| - Dashboard      | (Breadcrumbs / Page Header)         | Drawer        |
| - Jobs           |                                     | (toggleable,  |
| - Candidates     |                                     | context-aware,|
| - Bulk Uploads   |  Active Route View                  | HITL approval |
| - Interviews     |                                     | cards)        |
| - Emails         |                                     |               |
| - Analytics      |                                     |               |
| - Approvals (3)  |                                     |               |
| ---------------- |                                     |               |
| - AI Monitoring* |                                     |               |
| - Admin*         |                                     |               |
+------------------+-------------------------------------+---------------+
* Visible to owner/admin roles only
```

---

## 3. Complete Route & Screen Map

### 3.1 Authentication & Onboarding (`(auth)`)
| Route | Screen Name | Purpose & Key Components |
| :--- | :--- | :--- |
| `/login` | Sign In | Email/password form, MFA challenge step, forgot password link, SSO button (future) |
| `/register` | Sign Up | Account creation + email verification prompt |
| `/verify-email` | Email Verification | Token verification status & resend action |
| `/forgot-password` | Reset Request | Safe email request form |
| `/reset-password` | Set New Password | Token-validated password reset |
| `/invite/[token]` | Accept Team Invite | Org preview, role badge, accept/join or register |
| `/onboarding` | Organization Setup Wizard | 4-step stepper: (1) Org profile & timezone, (2) Default pipeline stages, (3) Invite teammates, (4) Create first job or explore workspace |

### 3.2 Core Recruiter Workspace (`(app)`)
| Route | Screen Name | Key Modules / UI Elements |
| :--- | :--- | :--- |
| `/dashboard` | Recruitment Dashboard | Role-aware KPI strip, Pending Approvals widget, High-Match New Candidates list, Today's Interviews, Pipeline Funnel snapshot (Recharts), Overdue Scorecards, Quick Actions |
| `/jobs` | Job Requisitions List | Search/filter bar (status, department, owner), table/card toggle, headcount/applicant/match-avg columns, `+ Create Job` button |
| `/jobs/new` | Create Job & AI JD Generator | Split-pane wizard: left input form (brief, role, skills, comp, tone); right live **AI JD Editor**, Inclusive Language/Bias warnings with one-click fixes, and **Weighted Evaluation Rubric Builder** |
| `/jobs/[jobId]` | Job Workspace Shell | Shared job header (status pill, rubric version badge, `Upload Resumes`, `Re-score All`, `AI Copilot`) + sub-tabs below |
| `/jobs/[jobId]/pipeline` | Recruitment Pipeline (Kanban) | `@dnd-kit` drag-and-drop stage lanes, candidate cards (score tier badge, top matched skills, pending screening/interview chip), bulk selection bar, stage-gate validation modal |
| `/jobs/[jobId]/candidates` | Job Applicants Table | Sortable dense table (`overall_score`, `lexical`, `semantic`, `hard_constraints`, stage, screening status), side-by-side compare selector (up to 3) |
| `/jobs/[jobId]/rubric` | Rubric & Pipeline Config | Weighted criteria editor (auto-normalized to 100%), must-haves, pipeline stage template editor, gate rules |
| `/jobs/[jobId]/screening` | Screening Campaign Setup | Mode selector (`async_chat` / `questionnaire` / `transcript_eval`), question builder, guardrail toggles, active sessions table, escalation alerts |
| `/jobs/[jobId]/settings` | Job Settings & Team | Hiring team assignments, auto-match thresholds, archive/close controls |
| `/candidates` | Talent Pool & Hybrid Search | Toggle **Keyword/Facet Search** vs. **AI Semantic Search**; filter chips (skills, exp, location, tags, match score, source); duplicate-review banner |
| `/candidates/duplicates` | Duplicate Resolution Queue | Side-by-side field comparison cards, similarity score, `Merge Candidates` or `Dismiss` actions |
| `/candidates/[candidateId]` | Candidate 360 Profile | Header (name, contact, stage badge, quick actions: Email / Schedule / Screen / Move) + tabs: **Overview & Match Breakdown** (evidence quotes linked to PDF), **Resume Viewer** (split parsed JSON + PDF preview), **Applications & Timeline**, **AI Screening Transcript**, **Interviews & Scorecards** (with AI synthesis), **Emails & Notes**, **Audit** |
| `/uploads` | Bulk Resume Upload Center | Multi-file / ZIP dropzone, target job selector, live SSE batch progress table, per-file status pills (`parsing`, `embedding`, `matching`, `duplicate`, `failed`), `Retry Failed` button |
| `/uploads/[batchId]` | Batch Detail Monitor | Live progress bar, failure error inspector, links to parsed candidates |
| `/interviews` | Interviews Calendar & List | Week/day/agenda views, filter by job/interviewer, upcoming & pending-slot sections, `Schedule Interview` modal with slot builder |
| `/interviews/[interviewId]` | Interview & Scorecard View | Candidate brief (with match probe questions), meeting link/ICS status, structured **Scorecard Form** (blind-mode notice until own submitted), peer feedback list |
| `/emails` | Email Center | Tabs: **Drafts / Awaiting Approval**, **Sent & Tracking** (delivered/opened/bounced), **Templates** (variable editor + live preview), **Automation Rules** (trigger → template → send mode) |
| `/approvals` | HITL Approval Queue | Dedicated triage inbox for all paused LangGraph actions (emails, stage moves, rejections) with risk badges, payload diff preview, `Approve` / `Edit & Approve` / `Reject` |
| `/copilot` | Full-Page AI Copilot | Thread history sidebar, contextual scope selector (Global / Job / Candidate), streaming markdown responses, entity citation pills, embedded HITL Approval Cards |
| `/analytics` | Analytics & Reports | Date/dept/job/source filters, Funnel conversion chart, Time-in-stage bar chart, Source ROI table, Scorecard SLA metrics, AI vs. Human Agreement chart, **AI Executive Digest** panel, CSV/PDF async export drawer |

### 3.3 Admin & AI Operations (`(app)/admin`, `(app)/ai-ops` — `owner`/`admin` only)
| Route | Screen Name | Key Modules / UI Elements |
| :--- | :--- | :--- |
| `/ai-ops` | AI Agent Monitoring Dashboard | Overview cards (Runs, Failure Rate, p95 Latency, Token Spend, Budget Burn bar), time-series charts, Kill Switch toggles per agent graph |
| `/ai-ops/runs` | Agent Run & Trace Explorer | Filter by graph/status/date/user; slide-over **Step-by-Step Trace Viewer** (LangGraph nodes, latency waterfall, token cost, PII-redacted I/O, `Replay Run`) |
| `/ai-ops/prompts` | Prompt & Model Registry | Active/historical prompt versions, model tier mappings, hash diff view |
| `/admin/organization` | Organization & Security | Name, logo, timezone, data retention policy, blind-scoring & blind-feedback defaults, AI budget cap |
| `/admin/members` | Users, Roles & Invites | Member table, RBAC role dropdowns, invite modal, pending invites, suspend action |
| `/admin/pipelines` | Default Pipeline & Scorecard Templates | Reusable org-level stage templates and interview scorecard schemas |
| `/admin/integrations` | Email & Calendar Setup | Sender domain SPF/DKIM verification status, provider config, Calendar OAuth placeholders |
| `/admin/billing` | Usage, Quotas & Plan | Progress bars (seats, active jobs, monthly resumes, AI tokens, storage), plan tier overview |
| `/admin/audit-logs` | Immutable Audit Log | Searchable/filterable security & compliance log (actor, action, resource, IP, timestamp, diff drawer) |

### 3.4 External Candidate Portal (`(portal)` — Minimal, Branded, Mobile-First)
| Route | Screen Name | Purpose |
| :--- | :--- | :--- |
| `/portal/screening/[token]` | AI Screening Assistant Portal | Branded header, clear **AI Assistant Disclosure**, chat/Q&A interface with progress indicator, *"Request a human recruiter"* button, completion confirmation |
| `/portal/booking/[token]` | Interview Self-Scheduling | Timezone detector/selector, clean slot picker grid, confirmation summary + `.ics` download |
| `/portal/status/expired` | Link Expired / Invalid | Friendly message with contact email instructions |

---

## 4. Key Reusable UI Component Library (`src/components/`)

- **Layout & Navigation:** `AppShell`, `Sidebar`, `TopBar`, `OrgSwitcher`, `CommandPalette` (`Cmd+K`), `CopilotDrawer`.
- **AI & Trust Components:** `MatchScoreRing`, `MatchTierBadge`, `EvidenceQuoteCard`, `BiasFlagInline`, `ConfidencePill`, `HITLApprovalCard`, `AgentStatusBadge`, `StreamingMarkdown`.
- **Data Display:** `DataTable` (TanStack Table + virtualized rows option), `KanbanBoard` / `KanbanCard`, `PdfResumeViewer` (side-by-side with parsed JSON), `TimelineEventList`, `EmptyState`, `ErrorBoundaryState`.
- **Feedback & States:** Every data screen defines **Loading (skeleton)**, **Empty (with CTA)**, **Partial Failure (retry)**, and **Forbidden (RBAC)** states.

---

## 5. Primary User Flows

### Flow A: First-Time Org → First Shortlist
`/register` → `/verify-email` → `/onboarding` → `/jobs/new` *(AI JD & Rubric)* → `/uploads` *(Bulk drop 50 PDFs + SSE)* → `/jobs/[id]/pipeline` *(Sorted by match score)* → `/candidates/[id]` *(Verify evidence quotes)*.

### Flow B: Copilot-Assisted Outreach with HITL Guardrail
Open `CopilotDrawer` on `/jobs/[id]/pipeline` → *"Compare top 3 candidates and draft interview invites for the top 2"* → Copilot calls read tools → renders comparison table + citations → calls `send_email_message` → LangGraph interrupts → `HITLApprovalCard` appears → Recruiter edits subject & clicks **Approve & Send** → Graph resumes & dispatches via `emails` queue.

### Flow C: Candidate Async Screening → Scorecard → Synthesis
Recruiter invites candidate from `/candidates/[id]` → Candidate completes `/portal/screening/[token]` → Recruiter reviews transcript & advances stage → Schedules interview slot → Candidate books via `/portal/booking/[token]` → Panel submits blind scorecards on `/interviews/[id]` → Hiring Manager opens **AI Scorecard Synthesis** on candidate profile.
