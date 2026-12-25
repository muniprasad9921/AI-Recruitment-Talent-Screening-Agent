# Local Development Requirements & Setup

This guide documents everything required to run **TalentFlow AI** locally.

## 1. Required Tools

| Tool | Minimum Version | Purpose |
| :--- | :--- | :--- |
| **Node.js** | 20 LTS | Runs the Next.js frontend |
| **npm** | 9+ | Frontend package management |
| **Python** | 3.10+ (3.12 recommended for prod) | Runs the FastAPI backend |
| **Docker Desktop** | 24+ (Compose v2) | Runs PostgreSQL 16 (`pgvector`) & Redis 7 locally |

## 2. Environment Variables

Copy `.env.example` into place before starting services:

```powershell
Copy-Item .env.example .env
Copy-Item .env.example backend\.env
Copy-Item .env.example frontend\.env.local
```

> **Security note:** Never commit `.env` or `.env.local` files. Only `.env.example` belongs in Git.

## 3. Infrastructure Services (Docker Compose)

From the repository root:

```powershell
# Start PostgreSQL 16 (with pgvector) and Redis 7
docker compose -f infrastructure/docker-compose.yml up -d

# Check status and healthchecks
docker compose -f infrastructure/docker-compose.yml ps

# View logs
docker compose -f infrastructure/docker-compose.yml logs -f

# Stop services (preserves volumes)
docker compose -f infrastructure/docker-compose.yml down
```

### Services & Ports
| Service | Image | Default Port | Notes |
| :--- | :--- | :--- | :--- |
| PostgreSQL | `pgvector/pgvector:pg16` | `5432` | Auto-runs `infrastructure/postgres/init/01_init.sql` (`pgcrypto`, `citext`, `pg_trgm`, `vector`, `langgraph` schema) |
| Redis | `redis:7-alpine` | `6379` | Configured with AOF persistence & `noeviction` (safe for Celery broker) |

## 4. Without Docker (Native Local Alternative)

- **PostgreSQL:** Install PostgreSQL 16+ with the `pgvector` extension, create database `talentflow_ai`, and run `infrastructure/postgres/init/01_init.sql`.
- **Redis:** Install Redis 7+ (or Memurai/WSL2 Redis on Windows) listening on `localhost:6379`.
- **Health degradation:** `/api/v1/health/live` still returns `200 OK` without DB/Redis, while `/api/v1/health/ready` accurately reports `503` with per-service status until both are reachable.

## 5. Common Troubleshooting

- **Port 5432 or 6379 already in use:** Change `POSTGRES_PORT` / `REDIS_PORT` in `.env` and update `DATABASE_URL` / `REDIS_URL` in `backend/.env`.
- **PowerShell script execution policy:** If `Activate.ps1` is blocked, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Reset local database volume:** `docker compose -f infrastructure/docker-compose.yml down -v` (destroys local dev data).
