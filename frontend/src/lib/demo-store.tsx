"use client";

import * as React from "react";

/* -------------------------------------------------------------------------- */
/* Types — clearly scoped for TalentFlow AI local interactive demo store      */
/* -------------------------------------------------------------------------- */

export type JobStatus = "open" | "paused" | "draft" | "closed";

export type PipelineStage =
  | "Applied"
  | "Under Review"
  | "Screening"
  | "Interview"
  | "Offer"
  | "Hired";

export const PIPELINE_STAGES: PipelineStage[] = [
  "Applied",
  "Under Review",
  "Screening",
  "Interview",
  "Offer",
  "Hired",
];

export interface JobRecord {
  id: string;
  title: string;
  department: string;
  location: string;
  employmentType: "Full-time" | "Contract" | "Hybrid";
  salaryRange: string;
  status: JobStatus;
  applicants: number;
  hiringManager: string;
  description: string;
  requirements: string[];
  postedAt: string;
}

export interface ExperienceItem {
  role: string;
  company: string;
  period: string;
  summary: string;
}

export interface ApplicationHistoryItem {
  jobTitle: string;
  stage: PipelineStage;
  date: string;
}

export interface RecruiterNote {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface CandidateRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  currentRole: string;
  currentCompany: string;
  yearsExp: number;
  jobId: string;
  stage: PipelineStage;
  source: "Referral" | "LinkedIn" | "Careers Page" | "Job Board" | "Agency";
  recruiter: string;
  skills: string[];
  summary: string;
  resumeFileName: string;
  resumeTextPreview: string;
  experience: ExperienceItem[];
  applicationHistory: ApplicationHistoryItem[];
  notes: RecruiterNote[];
  lastActivity: string;
  matchScoreDemo: number;
  matchedSkillsDemo: string[];
  missingSkillsDemo: string[];
  evidenceQuotesDemo: string[];
  matchExplanationDemo: string;
  overrideTier?: "Strong Fit" | "Good Fit" | "Partial Fit" | "Hold";
}

export interface ResumeUploadRecord {
  id: string;
  fileName: string;
  fileType: "PDF" | "DOCX";
  sizeLabel: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  candidateName: string;
  extractedSkills: string[];
  experienceYears: number;
  uploadedAt: string;
  errorMessage?: string;
}

export interface ScreeningQuestion {
  id: string;
  question: string;
  focus: string;
}

export interface ScreeningSessionRecord {
  id: string;
  candidateId: string;
  candidateName: string;
  jobId: string;
  jobTitle: string;
  status: "pending_review" | "approved" | "hold" | "flagged";
  responses: { question: string; answer: string }[];
  demoSummary: string;
  recruiterNote: string;
}

export interface InterviewRecord {
  id: string;
  candidateName: string;
  jobTitle: string;
  stage: string;
  date: string; // YYYY-MM-DD
  time: string;
  interviewer: string;
  format: "Video" | "Onsite" | "Phone";
  status: "scheduled" | "completed" | "cancelled";
  scorecard?: {
    technical: number;
    communication: number;
    problemSolving: number;
    recommendation: "Strong Yes" | "Yes" | "Hold" | "No";
    notes: string;
  };
}

export interface TeamMemberRecord {
  id: string;
  name: string;
  email: string;
  role: "Owner" | "Admin" | "Recruiter" | "Hiring Manager" | "Interviewer" | "Viewer";
  department: string;
  status: "active" | "invited";
  joinedAt: string;
}

export interface AgentRunRecord {
  id: string;
  agentName: string;
  target: string;
  status: "completed" | "running" | "failed" | "awaiting_approval";
  latencyMs: number;
  tokensDemo: number;
  retries: number;
  errorMessage?: string;
  approvalStatus: "not_required" | "pending" | "approved" | "rejected";
  executedAt: string;
}

export interface ActivityFeedItem {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
}

export interface PendingActionRecord {
  id: string;
  title: string;
  context: string;
  dueLabel: string;
  priority: "urgent" | "normal" | "low";
  done: boolean;
}

export interface OrgSettingsState {
  orgName: string;
  timezone: string;
  blindScoringDefault: boolean;
  blindFeedbackDefault: boolean;
  requireRejectionReason: boolean;
  emailNotifications: boolean;
  retentionDays: number;
}

/* -------------------------------------------------------------------------- */
/* Seed Demo Data                                                             */
/* -------------------------------------------------------------------------- */

const INITIAL_JOBS: JobRecord[] = [
  {
    id: "job-1",
    title: "Senior Backend Engineer",
    department: "Engineering",
    location: "Remote (US/EU)",
    employmentType: "Full-time",
    salaryRange: "$155k – $185k",
    status: "open",
    applicants: 64,
    hiringManager: "Elena Vance",
    description:
      "Lead architecture and reliability for distributed Python/FastAPI services, PostgreSQL data modeling, and asynchronous event processing.",
    requirements: [
      "5+ years building production Python APIs",
      "Deep PostgreSQL performance & schema design",
      "Experience with Redis, Celery, or message queues",
      "Track record designing multi-tenant cloud services",
    ],
    postedAt: "6 days ago",
  },
  {
    id: "job-2",
    title: "Staff ML Platform Engineer",
    department: "AI Platform",
    location: "San Francisco, CA (Hybrid)",
    employmentType: "Full-time",
    salaryRange: "$195k – $235k",
    status: "open",
    applicants: 38,
    hiringManager: "Dr. Ravi Menon",
    description:
      "Own vector retrieval pipelines, LLM evaluation harnesses, prompt versioning, and cost/latency observability across agentic workflows.",
    requirements: [
      "Experience with RAG / pgvector / hybrid search",
      "LLM evaluation, guardrails & observability",
      "Strong Python & container orchestration skills",
      "Cross-functional technical leadership",
    ],
    postedAt: "11 days ago",
  },
  {
    id: "job-3",
    title: "Senior Product Designer",
    department: "Design",
    location: "New York, NY (Hybrid)",
    employmentType: "Full-time",
    salaryRange: "$140k – $170k",
    status: "open",
    applicants: 52,
    hiringManager: "Sophia Chen",
    description:
      "Shape high-clarity enterprise recruiting workflows, design systems, and transparent human-in-the-loop AI interaction patterns.",
    requirements: [
      "Portfolio of B2B SaaS workflows & design systems",
      "Fluency in Figma & interactive prototyping",
      "Strong user research and accessibility instincts",
    ],
    postedAt: "14 days ago",
  },
  {
    id: "job-4",
    title: "DevOps & Cloud Security Engineer",
    department: "Infrastructure",
    location: "Remote",
    employmentType: "Full-time",
    salaryRange: "$150k – $178k",
    status: "open",
    applicants: 29,
    hiringManager: "Marcus Grant",
    description:
      "Harden SOC 2-ready cloud infrastructure, CI/CD pipelines, secrets management, and observability across Kubernetes and managed PostgreSQL.",
    requirements: [
      "Terraform & AWS/GCP production ownership",
      "Kubernetes security & IAM least-privilege",
      "Prometheus, Grafana, OpenTelemetry monitoring",
    ],
    postedAt: "19 days ago",
  },
  {
    id: "job-5",
    title: "Enterprise Account Executive",
    department: "Sales",
    location: "London, UK",
    employmentType: "Full-time",
    salaryRange: "£95k – £120k + OTE",
    status: "paused",
    applicants: 21,
    hiringManager: "Liam Gallagher",
    description:
      "Drive mid-market and enterprise SaaS acquisition across HR and Talent Acquisition leaders in EMEA.",
    requirements: [
      "4+ years closing B2B SaaS deals",
      "Experience selling to HR/People Ops stakeholders",
      "Consultative discovery & pipeline forecasting",
    ],
    postedAt: "3 weeks ago",
  },
  {
    id: "job-6",
    title: "Data Analyst (People Analytics)",
    department: "Analytics",
    location: "Remote",
    employmentType: "Contract",
    salaryRange: "$85/hr – $105/hr",
    status: "draft",
    applicants: 0,
    hiringManager: "Nadia Kowalski",
    description:
      "Design executive dashboards for hiring velocity, funnel drop-off diagnostics, and sourcing ROI across business units.",
    requirements: [
      "Advanced SQL & data modeling",
      "BI visualization (Recharts / Looker / Tableau)",
      "Clear executive storytelling with metrics",
    ],
    postedAt: "Draft",
  },
];

const INITIAL_CANDIDATES: CandidateRecord[] = [
  {
    id: "cand-1",
    name: "Priya Nair",
    email: "priya.nair@example.com",
    phone: "+1 (415) 555-0142",
    location: "Austin, TX",
    currentRole: "Senior Software Engineer",
    currentCompany: "CloudLedger",
    yearsExp: 7,
    jobId: "job-1",
    stage: "Interview",
    source: "Referral",
    recruiter: "Hannah Kim",
    skills: ["Python", "FastAPI", "PostgreSQL", "Redis", "Docker", "Kubernetes", "Celery"],
    summary:
      "Backend engineer specializing in high-throughput multi-tenant billing and workflow APIs with PostgreSQL optimization and event queues.",
    resumeFileName: "Priya_Nair_Resume_Demo.pdf",
    resumeTextPreview:
      "EXPERIENCE\nSenior Software Engineer — CloudLedger (2022–Present)\n• Architected multi-tenant FastAPI services serving 18M daily requests with PostgreSQL Row-Level Security.\n• Reduced p95 query latency by 62% using composite indexes and PgBouncer transaction pooling.\n• Built Celery/Redis batch processing pipelines handling 400k daily async tasks.",
    experience: [
      {
        role: "Senior Software Engineer",
        company: "CloudLedger",
        period: "2022 – Present",
        summary: "Led multi-tenant FastAPI & PostgreSQL RLS platform scaling to 18M req/day.",
      },
      {
        role: "Backend Engineer",
        company: "MetricStack",
        period: "2019 – 2022",
        summary: "Designed Python ingestion microservices, Redis caching, and CI/CD pipelines.",
      },
    ],
    applicationHistory: [
      { jobTitle: "Senior Backend Engineer", stage: "Interview", date: "Dec 20, 2026" },
      { jobTitle: "Backend Engineer (2025)", stage: "Under Review", date: "Aug 11, 2025" },
    ],
    notes: [
      {
        id: "n-1",
        author: "Hannah Kim",
        text: "Strong clarity on RLS multi-tenancy patterns during initial call (demo note).",
        createdAt: "2h ago",
      },
    ],
    lastActivity: "18m ago",
    matchScoreDemo: 94,
    matchedSkillsDemo: ["Python", "FastAPI", "PostgreSQL", "Redis", "Celery"],
    missingSkillsDemo: ["GraphQL"],
    evidenceQuotesDemo: [
      "\"Architected multi-tenant FastAPI services serving 18M daily requests with PostgreSQL Row-Level Security.\"",
      "\"Built Celery/Redis batch processing pipelines handling 400k daily async tasks.\"",
    ],
    matchExplanationDemo:
      "Sample preview explanation: strong overlap across all core backend requirements including multi-tenant PostgreSQL and async Celery workers.",
  },
  {
    id: "cand-2",
    name: "Aisha Rahman",
    email: "aisha.rahman@example.com",
    phone: "+1 (650) 555-0198",
    location: "San Francisco, CA",
    currentRole: "Senior ML Engineer",
    currentCompany: "VectorPulse",
    yearsExp: 8,
    jobId: "job-2",
    stage: "Offer",
    source: "LinkedIn",
    recruiter: "Hannah Kim",
    skills: ["Python", "pgvector", "LangGraph", "PyTorch", "SQL", "OpenTelemetry"],
    summary:
      "ML platform lead focused on hybrid semantic search, LLM evaluation harnesses, and production guardrail monitoring.",
    resumeFileName: "Aisha_Rahman_CV_Demo.pdf",
    resumeTextPreview:
      "EXPERIENCE\nSenior ML Engineer — VectorPulse (2021–Present)\n• Built hybrid BM25 + pgvector HNSW search ranking reducing false positives by 38%.\n• Deployed automated prompt regression evaluation pipelines with token-cost tracking.",
    experience: [
      {
        role: "Senior ML Engineer",
        company: "VectorPulse",
        period: "2021 – Present",
        summary: "Owned retrieval infrastructure, offline evals, and production LLM telemetry.",
      },
      {
        role: "Data Scientist",
        company: "Northstar Bio",
        period: "2018 – 2021",
        summary: "Built NLP extraction models and distributed Python batch workflows.",
      },
    ],
    applicationHistory: [
      { jobTitle: "Staff ML Platform Engineer", stage: "Offer", date: "Dec 19, 2026" },
    ],
    notes: [
      {
        id: "n-2",
        author: "Dr. Ravi Menon",
        text: "Panel unanimous 'Strong Yes' on systems architecture round (demo note).",
        createdAt: "4h ago",
      },
    ],
    lastActivity: "1h ago",
    matchScoreDemo: 96,
    matchedSkillsDemo: ["pgvector", "Python", "LLM Evaluation", "OpenTelemetry"],
    missingSkillsDemo: ["Go"],
    evidenceQuotesDemo: [
      "\"Built hybrid BM25 + pgvector HNSW search ranking reducing false positives by 38%.\"",
      "\"Deployed automated prompt regression evaluation pipelines with token-cost tracking.\"",
    ],
    matchExplanationDemo:
      "Sample preview explanation: directly mirrors hybrid search, evaluation, and observability needs of the Staff ML Platform role.",
  },
  {
    id: "cand-3",
    name: "Marcus Bennett",
    email: "marcus.bennett@example.com",
    phone: "+1 (212) 555-0164",
    location: "Brooklyn, NY",
    currentRole: "Product Designer",
    currentCompany: "FlowGrid",
    yearsExp: 6,
    jobId: "job-3",
    stage: "Under Review",
    source: "Careers Page",
    recruiter: "Daniel Ortiz",
    skills: ["Figma", "Design Systems", "User Research", "Prototyping", "Accessibility"],
    summary:
      "B2B SaaS designer experienced in complex workflow apps, component libraries, and WCAG-compliant enterprise dashboards.",
    resumeFileName: "Marcus_Bennett_Portfolio_Demo.pdf",
    resumeTextPreview:
      "EXPERIENCE\nProduct Designer — FlowGrid (2022–Present)\n• Re-architected multi-role analytics dashboard & Radix/Tailwind design system across 14 product squads.",
    experience: [
      {
        role: "Product Designer",
        company: "FlowGrid",
        period: "2022 – Present",
        summary: "Led enterprise SaaS design system and data-dense table UX patterns.",
      },
    ],
    applicationHistory: [
      { jobTitle: "Senior Product Designer", stage: "Under Review", date: "Dec 18, 2026" },
    ],
    notes: [],
    lastActivity: "3h ago",
    matchScoreDemo: 88,
    matchedSkillsDemo: ["Figma", "Design Systems", "Accessibility", "B2B SaaS"],
    missingSkillsDemo: ["Motion Prototyping"],
    evidenceQuotesDemo: [
      "\"Re-architected multi-role analytics dashboard & Radix/Tailwind design system across 14 product squads.\"",
    ],
    matchExplanationDemo:
      "Sample preview explanation: strong design systems and B2B enterprise workflow portfolio alignment.",
  },
  {
    id: "cand-4",
    name: "Tomasz Zielinski",
    email: "t.zielinski@example.com",
    phone: "+48 555 010 882",
    location: "Warsaw, Poland",
    currentRole: "DevOps Engineer",
    currentCompany: "NordicOps",
    yearsExp: 5,
    jobId: "job-4",
    stage: "Screening",
    source: "LinkedIn",
    recruiter: "Rachel Patel",
    skills: ["Terraform", "AWS", "Kubernetes", "Prometheus", "Grafana", "Docker"],
    summary:
      "Cloud infrastructure engineer focused on zero-downtime Kubernetes rollouts, IaC, and automated security checks.",
    resumeFileName: "Tomasz_Zielinski_CV_Demo.docx",
    resumeTextPreview:
      "EXPERIENCE\nDevOps Engineer — NordicOps (2021–Present)\n• Managed 12 EKS clusters via Terraform with OpenTelemetry and Grafana alerting.",
    experience: [
      {
        role: "DevOps Engineer",
        company: "NordicOps",
        period: "2021 – Present",
        summary: "Automated AWS/EKS provisioning, IAM hardening, and incident alerting.",
      },
    ],
    applicationHistory: [
      { jobTitle: "DevOps & Cloud Security Engineer", stage: "Screening", date: "Dec 21, 2026" },
    ],
    notes: [],
    lastActivity: "4h ago",
    matchScoreDemo: 82,
    matchedSkillsDemo: ["Terraform", "AWS", "Kubernetes", "Prometheus"],
    missingSkillsDemo: ["SOC 2 Audit Lead", "Vault"],
    evidenceQuotesDemo: [
      "\"Managed 12 EKS clusters via Terraform with OpenTelemetry and Grafana alerting.\"",
    ],
    matchExplanationDemo:
      "Sample preview explanation: solid IaC and observability experience; needs deeper probe on SOC 2 compliance automation.",
  },
  {
    id: "cand-5",
    name: "Elena Morales",
    email: "elena.morales@example.com",
    phone: "+44 20 5550 1823",
    location: "London, UK",
    currentRole: "Senior Account Executive",
    currentCompany: "PeopleSphere",
    yearsExp: 7,
    jobId: "job-5",
    stage: "Interview",
    source: "Agency",
    recruiter: "Daniel Ortiz",
    skills: ["Enterprise Sales", "SaaS", "Discovery", "HR Tech", "Forecasting"],
    summary:
      "Consistent quota-exceeding AE selling workforce planning and recruiting platforms across UK/EMEA.",
    resumeFileName: "Elena_Morales_Resume_Demo.pdf",
    resumeTextPreview:
      "EXPERIENCE\nSenior AE — PeopleSphere (2020–Present)\n• Closed $1.8M net-new ARR selling to VP Talent & CHRO buyers.",
    experience: [
      {
        role: "Senior Account Executive",
        company: "PeopleSphere",
        period: "2020 – Present",
        summary: "128% average annual quota attainment across EMEA enterprise accounts.",
      },
    ],
    applicationHistory: [
      { jobTitle: "Enterprise Account Executive", stage: "Interview", date: "Dec 16, 2026" },
    ],
    notes: [],
    lastActivity: "6h ago",
    matchScoreDemo: 86,
    matchedSkillsDemo: ["Enterprise Sales", "HR Tech", "Discovery"],
    missingSkillsDemo: ["Channel Partnerships"],
    evidenceQuotesDemo: [
      "\"Closed $1.8M net-new ARR selling to VP Talent & CHRO buyers.\"",
    ],
    matchExplanationDemo:
      "Sample preview explanation: strong domain-relevant enterprise sales background in HR technology.",
  },
  {
    id: "cand-6",
    name: "Kenji Takahashi",
    email: "kenji.t@example.com",
    phone: "+1 (206) 555-0177",
    location: "Seattle, WA",
    currentRole: "Backend Engineer",
    currentCompany: "DataHarbor",
    yearsExp: 6,
    jobId: "job-1",
    stage: "Hired",
    source: "Referral",
    recruiter: "Hannah Kim",
    skills: ["Python", "PostgreSQL", "FastAPI", "Kafka", "AWS"],
    summary:
      "Systems-oriented backend developer experienced in distributed APIs, SQL tuning, and reliable deployment tooling.",
    resumeFileName: "Kenji_Takahashi_Demo.pdf",
    resumeTextPreview:
      "EXPERIENCE\nBackend Engineer — DataHarbor (2020–Present)\n• Migrated legacy monolith endpoints to async FastAPI with PostgreSQL partitioning.",
    experience: [
      {
        role: "Backend Engineer",
        company: "DataHarbor",
        period: "2020 – Present",
        summary: "Async Python API migration and partitioned PostgreSQL storage.",
      },
    ],
    applicationHistory: [
      { jobTitle: "Senior Backend Engineer", stage: "Hired", date: "Dec 12, 2026" },
    ],
    notes: [],
    lastActivity: "1d ago",
    matchScoreDemo: 91,
    matchedSkillsDemo: ["Python", "FastAPI", "PostgreSQL"],
    missingSkillsDemo: ["Celery"],
    evidenceQuotesDemo: [
      "\"Migrated legacy monolith endpoints to async FastAPI with PostgreSQL partitioning.\"",
    ],
    matchExplanationDemo:
      "Sample preview explanation: accepted offer for Senior Backend Engineer (demo record).",
  },
  {
    id: "cand-7",
    name: "Sofia Alvarez",
    email: "sofia.alvarez@example.com",
    phone: "+1 (305) 555-0131",
    location: "Miami, FL",
    currentRole: "Software Engineer",
    currentCompany: "FinBridge",
    yearsExp: 4,
    jobId: "job-1",
    stage: "Applied",
    source: "Job Board",
    recruiter: "Rachel Patel",
    skills: ["Python", "Django", "PostgreSQL", "Docker"],
    summary:
      "Full-cycle Python developer moving from Django monoliths toward async FastAPI microservices.",
    resumeFileName: "Sofia_Alvarez_Demo.pdf",
    resumeTextPreview:
      "EXPERIENCE\nSoftware Engineer — FinBridge (2022–Present)\n• Built REST APIs in Django & PostgreSQL serving 400k banking customers.",
    experience: [
      {
        role: "Software Engineer",
        company: "FinBridge",
        period: "2022 – Present",
        summary: "Developed payment reconciliation services in Python and PostgreSQL.",
      },
    ],
    applicationHistory: [
      { jobTitle: "Senior Backend Engineer", stage: "Applied", date: "Dec 22, 2026" },
    ],
    notes: [],
    lastActivity: "2h ago",
    matchScoreDemo: 71,
    matchedSkillsDemo: ["Python", "PostgreSQL", "Docker"],
    missingSkillsDemo: ["FastAPI", "Redis", "Celery"],
    evidenceQuotesDemo: [
      "\"Built REST APIs in Django & PostgreSQL serving 400k banking customers.\"",
    ],
    matchExplanationDemo:
      "Sample preview explanation: solid Python/SQL base, though experience is slightly below the 5+ year senior rubric.",
  },
  {
    id: "cand-8",
    name: "David Okafor",
    email: "david.okafor@example.com",
    phone: "+1 (404) 555-0129",
    location: "Atlanta, GA",
    currentRole: "Applied AI Engineer",
    currentCompany: "QueryCraft",
    yearsExp: 5,
    jobId: "job-2",
    stage: "Applied",
    source: "Careers Page",
    recruiter: "Hannah Kim",
    skills: ["Python", "Embeddings", "Vector DBs", "FastAPI", "Docker"],
    summary:
      "Engineer building document Q&A pipelines, chunking strategies, and semantic retrieval APIs.",
    resumeFileName: "David_Okafor_CV_Demo.pdf",
    resumeTextPreview:
      "EXPERIENCE\nApplied AI Engineer — QueryCraft (2023–Present)\n• Built semantic document search pipelines using open embeddings and FastAPI.",
    experience: [
      {
        role: "Applied AI Engineer",
        company: "QueryCraft",
        period: "2023 – Present",
        summary: "Document parsing, vector search indexing, and retrieval evaluation.",
      },
    ],
    applicationHistory: [
      { jobTitle: "Staff ML Platform Engineer", stage: "Applied", date: "Dec 21, 2026" },
    ],
    notes: [],
    lastActivity: "5h ago",
    matchScoreDemo: 78,
    matchedSkillsDemo: ["Python", "Embeddings", "Vector DBs"],
    missingSkillsDemo: ["pgvector HNSW tuning", "OpenTelemetry"],
    evidenceQuotesDemo: [
      "\"Built semantic document search pipelines using open embeddings and FastAPI.\"",
    ],
    matchExplanationDemo:
      "Sample preview explanation: strong applied RAG skills; less evidence of staff-level platform ownership.",
  },
];

const INITIAL_RESUMES: ResumeUploadRecord[] = [
  {
    id: "res-1",
    fileName: "Priya_Nair_Resume_Demo.pdf",
    fileType: "PDF",
    sizeLabel: "412 KB",
    status: "completed",
    progress: 100,
    candidateName: "Priya Nair",
    extractedSkills: ["Python", "FastAPI", "PostgreSQL", "Redis", "Celery", "Docker"],
    experienceYears: 7,
    uploadedAt: "25m ago",
  },
  {
    id: "res-2",
    fileName: "Tomasz_Zielinski_CV_Demo.docx",
    fileType: "DOCX",
    sizeLabel: "288 KB",
    status: "completed",
    progress: 100,
    candidateName: "Tomasz Zielinski",
    extractedSkills: ["Terraform", "AWS", "Kubernetes", "Prometheus", "Grafana"],
    experienceYears: 5,
    uploadedAt: "2h ago",
  },
  {
    id: "res-3",
    fileName: "Scanned_Portfolio_Sample_Demo.pdf",
    fileType: "PDF",
    sizeLabel: "4.8 MB",
    status: "failed",
    progress: 40,
    candidateName: "Unknown (OCR Required)",
    extractedSkills: [],
    experienceYears: 0,
    uploadedAt: "3h ago",
    errorMessage:
      "Demo simulated error: Low native text density; requires Gemini Vision OCR worker in backend phase.",
  },
];

const INITIAL_SCREENING_QUESTIONS: ScreeningQuestion[] = [
  {
    id: "sq-1",
    question: "Describe a production multi-tenant system you scaled and how you prevented cross-tenant leaks.",
    focus: "Architecture & Security",
  },
  {
    id: "sq-2",
    question: "How do you investigate and eliminate p95 latency spikes in PostgreSQL under concurrent load?",
    focus: "Database Performance",
  },
  {
    id: "sq-3",
    question: "What retry, timeout, and dead-letter patterns do you enforce in async task queues?",
    focus: "Distributed Reliability",
  },
];

const INITIAL_SCREENING_SESSIONS: ScreeningSessionRecord[] = [
  {
    id: "scr-1",
    candidateId: "cand-1",
    candidateName: "Priya Nair",
    jobId: "job-1",
    jobTitle: "Senior Backend Engineer",
    status: "pending_review",
    responses: [
      {
        question: INITIAL_SCREENING_QUESTIONS[0].question,
        answer:
          "Used PostgreSQL Row-Level Security with transaction-local set_config under a non-superuser role, backed by automated cross-tenant integration tests.",
      },
      {
        question: INITIAL_SCREENING_QUESTIONS[1].question,
        answer:
          "Start with pg_stat_statements and EXPLAIN (ANALYZE, BUFFERS), fix composite tenant-leading indexes, and manage pool saturation with PgBouncer.",
      },
      {
        question: INITIAL_SCREENING_QUESTIONS[2].question,
        answer:
          "Idempotency keys, bounded retries with exponential backoff + jitter, separate queues by workload SLA, and replayable DLQ records.",
      },
    ],
    demoSummary:
      "Demo summary preview: crisp, hands-on answers matching the target backend rubric across security, SQL tuning, and async queues.",
    recruiterNote: "",
  },
  {
    id: "scr-2",
    candidateId: "cand-4",
    candidateName: "Tomasz Zielinski",
    jobId: "job-4",
    jobTitle: "DevOps & Cloud Security Engineer",
    status: "hold",
    responses: [
      {
        question: "How do you enforce least-privilege IAM in Kubernetes?",
        answer:
          "Use IRSA/Workload Identity per service account, RBAC scoped to namespaces, and automated policy checks in CI.",
      },
      {
        question: "Describe your experience automating SOC 2 evidence collection.",
        answer:
          "Collaborated with security leads on manual audit exports; looking to automate more controls in my next role.",
      },
    ],
    demoSummary:
      "Demo summary preview: strong EKS/IAM fundamentals; light on hands-on SOC 2 automation experience.",
    recruiterNote: "Follow up on compliance automation interest (demo).",
  },
];

const INITIAL_INTERVIEWS: InterviewRecord[] = [
  {
    id: "int-1",
    candidateName: "Priya Nair",
    jobTitle: "Senior Backend Engineer",
    stage: "Technical Panel",
    date: "2026-12-23",
    time: "10:00 AM",
    interviewer: "Elena Vance",
    format: "Video",
    status: "scheduled",
  },
  {
    id: "int-2",
    candidateName: "Elena Morales",
    jobTitle: "Enterprise Account Executive",
    stage: "Executive Round",
    date: "2026-12-24",
    time: "02:30 PM",
    interviewer: "Liam Gallagher",
    format: "Video",
    status: "scheduled",
  },
  {
    id: "int-3",
    candidateName: "Aisha Rahman",
    jobTitle: "Staff ML Platform Engineer",
    stage: "System Design",
    date: "2026-12-21",
    time: "11:00 AM",
    interviewer: "Dr. Ravi Menon",
    format: "Video",
    status: "completed",
    scorecard: {
      technical: 5,
      communication: 5,
      problemSolving: 5,
      recommendation: "Strong Yes",
      notes: "Outstanding retrieval evaluation rigor and clear trade-off communication (demo).",
    },
  },
  {
    id: "int-4",
    candidateName: "Marcus Bennett",
    jobTitle: "Senior Product Designer",
    stage: "Portfolio Deep Dive",
    date: "2026-12-26",
    time: "03:00 PM",
    interviewer: "Sophia Chen",
    format: "Onsite",
    status: "scheduled",
  },
];

const INITIAL_TEAM: TeamMemberRecord[] = [
  {
    id: "tm-1",
    name: "Hannah Kim",
    email: "hannah.kim@talentflow.demo",
    role: "Owner",
    department: "Talent Acquisition",
    status: "active",
    joinedAt: "Jan 2026",
  },
  {
    id: "tm-2",
    name: "Elena Vance",
    email: "elena.vance@talentflow.demo",
    role: "Hiring Manager",
    department: "Engineering",
    status: "active",
    joinedAt: "Mar 2026",
  },
  {
    id: "tm-3",
    name: "Daniel Ortiz",
    email: "daniel.ortiz@talentflow.demo",
    role: "Recruiter",
    department: "Talent Acquisition",
    status: "active",
    joinedAt: "May 2026",
  },
  {
    id: "tm-4",
    name: "Dr. Ravi Menon",
    email: "ravi.menon@talentflow.demo",
    role: "Admin",
    department: "AI Platform",
    status: "active",
    joinedAt: "Jun 2026",
  },
  {
    id: "tm-5",
    name: "Sophia Chen",
    email: "sophia.chen@talentflow.demo",
    role: "Interviewer",
    department: "Design",
    status: "invited",
    joinedAt: "Pending",
  },
];

const INITIAL_AGENT_RUNS: AgentRunRecord[] = [
  {
    id: "run-101",
    agentName: "resume_parser_graph",
    target: "Priya_Nair_Resume_Demo.pdf",
    status: "completed",
    latencyMs: 3420,
    tokensDemo: 1840,
    retries: 0,
    approvalStatus: "not_required",
    executedAt: "24m ago",
  },
  {
    id: "run-102",
    agentName: "candidate_matching_graph",
    target: "Priya Nair → Senior Backend Engineer",
    status: "completed",
    latencyMs: 4180,
    tokensDemo: 2610,
    retries: 0,
    approvalStatus: "not_required",
    executedAt: "22m ago",
  },
  {
    id: "run-103",
    agentName: "copilot_graph",
    target: "Draft outreach email → Aisha Rahman",
    status: "awaiting_approval",
    latencyMs: 2890,
    tokensDemo: 1920,
    retries: 0,
    approvalStatus: "pending",
    executedAt: "1h ago",
  },
  {
    id: "run-104",
    agentName: "resume_parser_graph",
    target: "Scanned_Portfolio_Sample_Demo.pdf",
    status: "failed",
    latencyMs: 6120,
    tokensDemo: 510,
    retries: 2,
    errorMessage: "Demo error: OCR fallback worker not connected in frontend-only preview.",
    approvalStatus: "not_required",
    executedAt: "3h ago",
  },
  {
    id: "run-105",
    agentName: "screening_assistant_graph",
    target: "Tomasz Zielinski → DevOps Engineer",
    status: "awaiting_approval",
    latencyMs: 3110,
    tokensDemo: 2150,
    retries: 0,
    approvalStatus: "pending",
    executedAt: "5h ago",
  },
];

const INITIAL_ACTIVITIES: ActivityFeedItem[] = [
  {
    id: "ev-1",
    actor: "Hannah Kim",
    action: "moved Priya Nair to Interview",
    target: "Senior Backend Engineer",
    timestamp: "18m ago",
  },
  {
    id: "ev-2",
    actor: "Demo Parser Preview",
    action: "queued sample extraction for",
    target: "Tomasz_Zielinski_CV_Demo.docx",
    timestamp: "2h ago",
  },
  {
    id: "ev-3",
    actor: "Dr. Ravi Menon",
    action: "submitted interview scorecard for",
    target: "Aisha Rahman",
    timestamp: "4h ago",
  },
  {
    id: "ev-4",
    actor: "Daniel Ortiz",
    action: "scheduled Executive Round with",
    target: "Elena Morales",
    timestamp: "6h ago",
  },
];

const INITIAL_PENDING_ACTIONS: PendingActionRecord[] = [
  {
    id: "pa-1",
    title: "Review 12 new applicants",
    context: "Senior Backend Engineer (demo)",
    dueLabel: "Due today",
    priority: "urgent",
    done: false,
  },
  {
    id: "pa-2",
    title: "Approve Copilot email draft",
    context: "Aisha Rahman — Offer follow-up (demo)",
    dueLabel: "Due in 2h",
    priority: "urgent",
    done: false,
  },
  {
    id: "pa-3",
    title: "Complete screening review",
    context: "Priya Nair — Backend rubric (demo)",
    dueLabel: "Due tomorrow",
    priority: "normal",
    done: false,
  },
  {
    id: "pa-4",
    title: "Confirm panel interview room",
    context: "Marcus Bennett — Portfolio Deep Dive (demo)",
    dueLabel: "Upcoming",
    priority: "low",
    done: false,
  },
];

const INITIAL_SETTINGS: OrgSettingsState = {
  orgName: "TalentFlow Demo Workspace",
  timezone: "America/New_York",
  blindScoringDefault: true,
  blindFeedbackDefault: true,
  requireRejectionReason: true,
  emailNotifications: true,
  retentionDays: 365,
};

/* -------------------------------------------------------------------------- */
/* Context & Provider                                                         */
/* -------------------------------------------------------------------------- */

interface DemoStoreValue {
  jobs: JobRecord[];
  candidates: CandidateRecord[];
  resumes: ResumeUploadRecord[];
  screeningQuestions: ScreeningQuestion[];
  screeningSessions: ScreeningSessionRecord[];
  interviews: InterviewRecord[];
  team: TeamMemberRecord[];
  agentRuns: AgentRunRecord[];
  activities: ActivityFeedItem[];
  pendingActions: PendingActionRecord[];
  settings: OrgSettingsState;
  addJob: (job: Omit<JobRecord, "id" | "applicants" | "postedAt">) => void;
  updateJob: (id: string, patch: Partial<JobRecord>) => void;
  deleteJob: (id: string) => void;
  moveCandidateStage: (candidateId: string, stage: PipelineStage) => void;
  addCandidateNote: (candidateId: string, text: string) => void;
  deleteCandidate: (candidateId: string) => void;
  setMatchOverride: (
    candidateId: string,
    tier: CandidateRecord["overrideTier"]
  ) => void;
  addResumeUpload: (rec: ResumeUploadRecord) => void;
  updateResumeUpload: (id: string, patch: Partial<ResumeUploadRecord>) => void;
  addScreeningQuestion: (question: string, focus: string) => void;
  removeScreeningQuestion: (id: string) => void;
  reviewScreeningSession: (
    id: string,
    status: ScreeningSessionRecord["status"],
    note: string
  ) => void;
  addInterview: (item: Omit<InterviewRecord, "id" | "status">) => void;
  submitScorecard: (
    interviewId: string,
    scorecard: NonNullable<InterviewRecord["scorecard"]>
  ) => void;
  inviteMember: (
    name: string,
    email: string,
    role: TeamMemberRecord["role"],
    department: string
  ) => void;
  updateMemberRole: (id: string, role: TeamMemberRecord["role"]) => void;
  removeMember: (id: string) => void;
  retryAgentRun: (id: string) => void;
  resolveAgentApproval: (id: string, decision: "approved" | "rejected") => void;
  togglePendingAction: (id: string) => void;
  updateSettings: (patch: Partial<OrgSettingsState>) => void;
  resetDemoData: () => void;
}

const DemoStoreContext = React.createContext<DemoStoreValue | null>(null);

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = React.useState<JobRecord[]>(INITIAL_JOBS);
  const [candidates, setCandidates] =
    React.useState<CandidateRecord[]>(INITIAL_CANDIDATES);
  const [resumes, setResumes] =
    React.useState<ResumeUploadRecord[]>(INITIAL_RESUMES);
  const [screeningQuestions, setScreeningQuestions] = React.useState<
    ScreeningQuestion[]
  >(INITIAL_SCREENING_QUESTIONS);
  const [screeningSessions, setScreeningSessions] = React.useState<
    ScreeningSessionRecord[]
  >(INITIAL_SCREENING_SESSIONS);
  const [interviews, setInterviews] =
    React.useState<InterviewRecord[]>(INITIAL_INTERVIEWS);
  const [team, setTeam] = React.useState<TeamMemberRecord[]>(INITIAL_TEAM);
  const [agentRuns, setAgentRuns] =
    React.useState<AgentRunRecord[]>(INITIAL_AGENT_RUNS);
  const [activities, setActivities] =
    React.useState<ActivityFeedItem[]>(INITIAL_ACTIVITIES);
  const [pendingActions, setPendingActions] = React.useState<
    PendingActionRecord[]
  >(INITIAL_PENDING_ACTIONS);
  const [settings, setSettings] =
    React.useState<OrgSettingsState>(INITIAL_SETTINGS);

  const pushActivity = React.useCallback(
    (action: string, target: string, actor = "You (Demo)") => {
      setActivities((prev) => [
        {
          id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          actor,
          action,
          target,
          timestamp: "Just now",
        },
        ...prev.slice(0, 14),
      ]);
    },
    []
  );

  const addJob = React.useCallback(
    (job: Omit<JobRecord, "id" | "applicants" | "postedAt">) => {
      const created: JobRecord = {
        ...job,
        id: `job_${Date.now()}`,
        applicants: 0,
        postedAt: "Just now",
      };
      setJobs((prev) => [created, ...prev]);
      pushActivity("created job requisition", created.title);
    },
    [pushActivity]
  );

  const updateJob = React.useCallback(
    (id: string, patch: Partial<JobRecord>) => {
      setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
    },
    []
  );

  const deleteJob = React.useCallback(
    (id: string) => {
      setJobs((prev) => {
        const target = prev.find((j) => j.id === id);
        if (target) pushActivity("archived job", target.title);
        return prev.filter((j) => j.id !== id);
      });
    },
    [pushActivity]
  );

  const moveCandidateStage = React.useCallback(
    (candidateId: string, stage: PipelineStage) => {
      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          pushActivity(`moved ${c.name} to ${stage}`, c.currentRole);
          return {
            ...c,
            stage,
            lastActivity: "Just now",
            applicationHistory: [
              {
                jobTitle:
                  jobs.find((j) => j.id === c.jobId)?.title ?? c.currentRole,
                stage,
                date: "Today (demo)",
              },
              ...c.applicationHistory,
            ],
          };
        })
      );
    },
    [jobs, pushActivity]
  );

  const addCandidateNote = React.useCallback(
    (candidateId: string, text: string) => {
      setCandidates((prev) =>
        prev.map((c) =>
          c.id !== candidateId
            ? c
            : {
                ...c,
                lastActivity: "Just now",
                notes: [
                  {
                    id: `n_${Date.now()}`,
                    author: "You (Demo)",
                    text,
                    createdAt: "Just now",
                  },
                  ...c.notes,
                ],
              }
        )
      );
    },
    []
  );

  const deleteCandidate = React.useCallback(
    (candidateId: string) => {
      setCandidates((prev) => {
        const target = prev.find((c) => c.id === candidateId);
        if (target) pushActivity("removed demo candidate", target.name);
        return prev.filter((c) => c.id !== candidateId);
      });
    },
    [pushActivity]
  );

  const setMatchOverride = React.useCallback(
    (candidateId: string, tier: CandidateRecord["overrideTier"]) => {
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === candidateId ? { ...c, overrideTier: tier } : c
        )
      );
      pushActivity("recorded fit override on", candidateId);
    },
    [pushActivity]
  );

  const addResumeUpload = React.useCallback((rec: ResumeUploadRecord) => {
    setResumes((prev) => [rec, ...prev]);
  }, []);

  const updateResumeUpload = React.useCallback(
    (id: string, patch: Partial<ResumeUploadRecord>) => {
      setResumes((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
      );
    },
    []
  );

  const addScreeningQuestion = React.useCallback(
    (question: string, focus: string) => {
      setScreeningQuestions((prev) => [
        ...prev,
        { id: `sq_${Date.now()}`, question, focus },
      ]);
    },
    []
  );

  const removeScreeningQuestion = React.useCallback((id: string) => {
    setScreeningQuestions((prev) => prev.filter((q) => q.id !== id));
  }, []);

  const reviewScreeningSession = React.useCallback(
    (id: string, status: ScreeningSessionRecord["status"], note: string) => {
      setScreeningSessions((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, status, recruiterNote: note } : s
        )
      );
      pushActivity(`marked screening ${status.replace("_", " ")}`, id);
    },
    [pushActivity]
  );

  const addInterview = React.useCallback(
    (item: Omit<InterviewRecord, "id" | "status">) => {
      const created: InterviewRecord = {
        ...item,
        id: `int_${Date.now()}`,
        status: "scheduled",
      };
      setInterviews((prev) => [created, ...prev]);
      pushActivity(`scheduled interview with ${item.candidateName}`, item.jobTitle);
    },
    [pushActivity]
  );

  const submitScorecard = React.useCallback(
    (
      interviewId: string,
      scorecard: NonNullable<InterviewRecord["scorecard"]>
    ) => {
      setInterviews((prev) =>
        prev.map((i) =>
          i.id === interviewId ? { ...i, status: "completed", scorecard } : i
        )
      );
      pushActivity("submitted interview scorecard for", interviewId);
    },
    [pushActivity]
  );

  const inviteMember = React.useCallback(
    (
      name: string,
      email: string,
      role: TeamMemberRecord["role"],
      department: string
    ) => {
      setTeam((prev) => [
        ...prev,
        {
          id: `tm_${Date.now()}`,
          name,
          email,
          role,
          department,
          status: "invited",
          joinedAt: "Pending",
        },
      ]);
      pushActivity(`invited ${name} (${role})`, department);
    },
    [pushActivity]
  );

  const updateMemberRole = React.useCallback(
    (id: string, role: TeamMemberRecord["role"]) => {
      setTeam((prev) => prev.map((m) => (m.id === id ? { ...m, role } : m)));
    },
    []
  );

  const removeMember = React.useCallback(
    (id: string) => {
      setTeam((prev) => {
        const target = prev.find((m) => m.id === id);
        if (target) pushActivity("removed team member", target.name);
        return prev.filter((m) => m.id !== id);
      });
    },
    [pushActivity]
  );

  const retryAgentRun = React.useCallback((id: string) => {
    setAgentRuns((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: "completed",
              retries: r.retries + 1,
              errorMessage: undefined,
              executedAt: "Just now (demo retry)",
            }
          : r
      )
    );
  }, []);

  const resolveAgentApproval = React.useCallback(
    (id: string, decision: "approved" | "rejected") => {
      setAgentRuns((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                approvalStatus: decision,
                status: decision === "approved" ? "completed" : "failed",
                executedAt: "Just now",
              }
            : r
        )
      );
      pushActivity(`marked agent approval ${decision}`, id);
    },
    [pushActivity]
  );

  const togglePendingAction = React.useCallback((id: string) => {
    setPendingActions((prev) =>
      prev.map((a) => (a.id === id ? { ...a, done: !a.done } : a))
    );
  }, []);

  const updateSettings = React.useCallback(
    (patch: Partial<OrgSettingsState>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const resetDemoData = React.useCallback(() => {
    setJobs(INITIAL_JOBS);
    setCandidates(INITIAL_CANDIDATES);
    setResumes(INITIAL_RESUMES);
    setScreeningQuestions(INITIAL_SCREENING_QUESTIONS);
    setScreeningSessions(INITIAL_SCREENING_SESSIONS);
    setInterviews(INITIAL_INTERVIEWS);
    setTeam(INITIAL_TEAM);
    setAgentRuns(INITIAL_AGENT_RUNS);
    setActivities(INITIAL_ACTIVITIES);
    setPendingActions(INITIAL_PENDING_ACTIONS);
    setSettings(INITIAL_SETTINGS);
  }, []);

  const value = React.useMemo<DemoStoreValue>(
    () => ({
      jobs,
      candidates,
      resumes,
      screeningQuestions,
      screeningSessions,
      interviews,
      team,
      agentRuns,
      activities,
      pendingActions,
      settings,
      addJob,
      updateJob,
      deleteJob,
      moveCandidateStage,
      addCandidateNote,
      deleteCandidate,
      setMatchOverride,
      addResumeUpload,
      updateResumeUpload,
      addScreeningQuestion,
      removeScreeningQuestion,
      reviewScreeningSession,
      addInterview,
      submitScorecard,
      inviteMember,
      updateMemberRole,
      removeMember,
      retryAgentRun,
      resolveAgentApproval,
      togglePendingAction,
      updateSettings,
      resetDemoData,
    }),
    [
      jobs,
      candidates,
      resumes,
      screeningQuestions,
      screeningSessions,
      interviews,
      team,
      agentRuns,
      activities,
      pendingActions,
      settings,
      addJob,
      updateJob,
      deleteJob,
      moveCandidateStage,
      addCandidateNote,
      deleteCandidate,
      setMatchOverride,
      addResumeUpload,
      updateResumeUpload,
      addScreeningQuestion,
      removeScreeningQuestion,
      reviewScreeningSession,
      addInterview,
      submitScorecard,
      inviteMember,
      updateMemberRole,
      removeMember,
      retryAgentRun,
      resolveAgentApproval,
      togglePendingAction,
      updateSettings,
      resetDemoData,
    ]
  );

  return (
    <DemoStoreContext.Provider value={value}>
      {children}
    </DemoStoreContext.Provider>
  );
}

export function useDemoStore() {
  const ctx = React.useContext(DemoStoreContext);
  if (!ctx) {
    throw new Error("useDemoStore must be used within DemoStoreProvider");
  }
  return ctx;
}
