# TalentFlow AI

Commercial-grade, multi-tenant **Agentic AI Recruitment & Talent Screening Platform** built with **Next.js (TypeScript)**, **FastAPI (Python)**, **PostgreSQL + pgvector**, **Redis + Celery**, and **Gemini API + LangGraph**.

> **Current Stage:** Phase 1 — Project Foundation.  
> Recruitment business modules, authentication, and AI agents are **not** implemented yet.

---

## Monorepo Structure

```text
TalentFlow-AI/                # Workspace root (d:/AI Recruitment & Talent Screening Agent)
├── frontend/                 # Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui
├── backend/                  # FastAPI modular backend + SQLAlchemy + Redis + structlog
├── docs/                     # Complete SaaS planning & architecture documentation
├── infrastructure/           # Docker Compose (PostgreSQL/pgvector, Redis) & local dev guide
├── scripts/                  # PowerShell helper scripts for local development
├── .env.example              # Environment variable template
├── .gitignore
└── README.md
```

---

## Planning Documentation

- [Product Requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [AI Agent Architecture](docs/AI_AGENT_ARCHITECTURE.md)
- [API Specification](docs/API_SPECIFICATION.md)
- [UI/UX Screen Map](docs/UI_UX_SCREEN_MAP.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)

---

## Prerequisites

- **Node.js** >= 20 LTS (verified with v26.13.0) & **npm** >= 9
- **Python** >= 3.10 (verified with 3.10.8)
- **Docker Desktop** (recommended for PostgreSQL 16 + `pgvector` and Redis 7)

See [infrastructure/LOCAL_DEV.md](infrastructure/LOCAL_DEV.md) for detailed local environment setup.

---

## Quick Start (Exact Commands)

### 1. Configure Environment
```powershell
Copy-Item .env.example .env
Copy-Item .env.example backend\.env
Copy-Item .env.example frontend\.env.local
```

### 2. Start Infrastructure (PostgreSQL + pgvector & Redis)
```powershell
docker compose -f infrastructure/docker-compose.yml up -d
```

### 3. Run the Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- API Docs (Swagger UI): http://localhost:8000/docs
- Liveness check: http://localhost:8000/api/v1/health/live
- Readiness check (DB + Redis): http://localhost:8000/api/v1/health/ready

### 4. Run the Frontend (Next.js)
In a new terminal:
```powershell
cd frontend
npm install
npm run dev
```
- Web App: http://localhost:3000

### 5. Run Verification Checks
```powershell
# Backend tests
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend lint & typecheck
cd frontend
npm run typecheck
npm run build
```

You can also use the helper scripts in `scripts/` (e.g., `scripts/dev-infra.ps1`, `scripts/run-backend.ps1`, `scripts/run-frontend.ps1`, `scripts/verify-health.ps1`).
