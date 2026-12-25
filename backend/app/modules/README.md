# Domain Modules (Planned)

This directory will house isolated business-domain modules as outlined in
`docs/TECHNICAL_ARCHITECTURE.md`. Each module will expose:

- `router.py` — FastAPI route handlers
- `service.py` — Business logic & tenant/RBAC orchestration
- `repository.py` — SQLAlchemy queries scoped by `org_id` + RLS
- `models.py` — ORM models inheriting from `app.db.base.Base`
- `schemas.py` — Pydantic v2 request/response contracts

No recruitment modules are implemented in Phase 1.
