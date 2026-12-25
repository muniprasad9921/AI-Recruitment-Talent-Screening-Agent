-- ==============================================================================
-- TalentFlow AI — PostgreSQL Initialization Script
-- Runs automatically once when the Docker postgres_data volume is first created.
-- ==============================================================================

-- Enable required extensions for multi-tenant SaaS, fuzzy search & embeddings
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Dedicated schema for LangGraph checkpoints (used in later AI phases)
CREATE SCHEMA IF NOT EXISTS langgraph;

-- NOTE: In Phase 2 (Auth & Multi-Tenant RLS), create and enforce the dedicated
-- non-superuser application role (talentflow_app) with NOBYPASSRLS so PostgreSQL
-- Row-Level Security policies cannot be bypassed by application queries.
