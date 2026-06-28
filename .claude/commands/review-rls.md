---
description: Audit Row Level Security across the MedFlow AI schema for tenant-isolation and patient-privacy gaps.
---

Review the Supabase RLS for MedFlow AI.

1. List every table in `supabase/migrations/` and confirm each has
   `enable row level security` AND at least one policy. Base-schema policies are
   in `16_rls_policies.sql`; tables added later define RLS in their own
   migration (`19`–`22`, e.g. family_*, navigation_*, report_deliveries,
   consultation_notes). Check all of them.
2. For each table, state which roles can SELECT/INSERT/UPDATE/DELETE and verify:
   - Patients/family can only reach rows they own/manage (`owns_patient`).
   - Staff are limited to their `hospital_id` (`is_member_of` / `has_role`).
   - No table leaks another hospital's data (tenant isolation).
   - `kb_chunks` / `match_kb_chunks` cannot cross hospitals.
3. Flag any table with RLS enabled but **no** policy (that table is fully locked),
   or any public-readable table that exposes patient data.
4. Output a table: `table | has_rls | policies | risk | fix`. Propose concrete
   SQL fixes for anything risky. Do not change files unless asked.
