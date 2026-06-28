-- ============================================================================
-- 00_extensions.sql
-- Run this FIRST. Enables required Postgres extensions.
-- ============================================================================

-- UUID generation
create extension if not exists "pgcrypto";

-- Vector similarity search for the AI Knowledge Base / RAG (Module 33)
-- and semantic search over reports & documents.
create extension if not exists "vector";

-- Trigram search for fuzzy doctor / medicine / test name lookups
create extension if not exists "pg_trgm";

-- Scheduling background jobs (reminders, follow-ups). Optional but recommended.
-- create extension if not exists "pg_cron";
