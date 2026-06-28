---
name: db-deploy
description: Apply the MedFlow AI Supabase SQL migrations in order (psql or Supabase CLI), or print copy-paste-ready SQL for the Supabase SQL Editor. Use when asked to set up / migrate / reset the database.
---

# Deploy the MedFlow AI database

Migrations are in `supabase/migrations/` and MUST run in numeric order
(`00_extensions` → … → `18_seed` → `19_family_circle` → `20_navigation_assistant`
→ `21_reports_appointments_diet` → `22_doctor_labs_notifications`). The last
file is whatever has the highest number — always run the full set.

## Option A — psql (CLI)
Requires the project DB connection string (Supabase → Project Settings →
Database → Connection string / URI). Then, from the project root:

```bash
for f in supabase/migrations/*.sql; do
  echo ">> $f"
  psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f "$f"
done
```

## Option B — Supabase CLI
```bash
supabase db push          # if using a linked project + migrations dir
```

## Option C — Dashboard (no CLI)
Open each file in `supabase/migrations/` in order and paste into
**SQL Editor → New query → Run**. `00` first, then every file in numeric order
through the highest-numbered migration (currently `22_doctor_labs_notifications`).

> Note: `22` runs `ALTER TYPE notification_type ADD VALUE …`. If the SQL Editor
> errors about adding an enum value inside a transaction, run those two
> statements on their own first, then the rest of the file.

## After migrating
1. Auth → Providers: enable **Email (OTP/Magic Link)** and **Google**.
2. Set **Site URL** = `NEXT_PUBLIC_APP_URL`.
3. Confirm Storage buckets exist (created by `17_storage_buckets.sql`).
4. Sanity check: `select count(*) from nutrient_reference;` (should be > 0).

Never commit the DB connection string or service-role key.
