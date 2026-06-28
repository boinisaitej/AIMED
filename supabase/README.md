# MedFlow AI — Supabase Database

Paste-ready SQL for the entire platform. Run the files **in order** in the
Supabase **SQL Editor** (Dashboard → SQL Editor → New query), or via the
Supabase CLI.

## Run order

| # | File | What it creates |
|---|------|-----------------|
| 00 | `00_extensions.sql` | pgcrypto, vector (pgvector), pg_trgm |
| 01 | `01_enums.sql` | shared enum types (roles, statuses, locales) |
| 02 | `02_tenancy.sql` | hospitals → branches → buildings → floors → rooms (Modules 1-5) |
| 03 | `03_users_roles.sql` | profiles, user_roles, RLS helper fns, new-user trigger |
| 04 | `04_departments_doctors.sql` | departments, doctors, leaves, reception (Modules 6-8) |
| 05 | `05_patients.sql` | patients, history, allergies, insurance, vitals (Patient + Family) |
| 06 | `06_appointments_queue.sql` | appointments + live queue (Modules 9-11) |
| 07 | `07_lab_radiology.sql` | labs, tests, orders, results, radiology (Modules 16-19) |
| 08 | `08_pharmacy_medication.sql` | medicines, prescriptions, reminders (Modules 21-22) |
| 09 | `09_records_documents.sql` | documents, AI report analyses, timeline (Modules 20, 23, 34) |
| 10 | `10_billing_insurance.sql` | bills, payments, claims (Modules 14-15) |
| 11 | `11_ai_diet_lifestyle.sql` | chat, symptom analyses, **diet plans**, risk, visit prep |
| 12 | `12_rag_knowledge.sql` | hospital knowledge base + pgvector search (Module 33) |
| 13 | `13_notifications_navigation.sql` | notifications, indoor nav graph, emergency (12, 27, 28) |
| 14 | `14_feedback_cms_audit.sql` | feedback, CMS, analytics, audit log (29, 30, 35, 36) |
| 15 | `15_functions_triggers.sql` | updated_at + auto health-timeline triggers |
| 16 | `16_rls_policies.sql` | **Row Level Security** for every table (Module 36) |
| 17 | `17_storage_buckets.sql` | Storage buckets + object RLS for medical files |
| 18 | `18_seed.sql` | demo hospital, doctor, tests, nutrient reference |
| 19 | `19_family_circle.sql` | family groups, members, invitations, access audit + RLS (Family Circle / Module 24) |
| 20 | `20_navigation_assistant.sql` | enriched nav graph, amenities, QR/beacon positioning, wayfinding sessions/steps, AI query log, journey-aware routing (AI Navigation Assistant / Module 12) |
| 21 | `21_reports_appointments_diet.sql` | lab→patient report delivery, report "questions for doctor", appointment "for whom", diet allergies |
| 22 | `22_doctor_labs_notifications.sql` | doctor live availability, lab address/phone/tests, notification types, consultation notes |

## Quick run (CLI)

```bash
# from project root, with SUPABASE db URL
for f in supabase/migrations/*.sql; do
  psql "$SUPABASE_DB_URL" -f "$f"
done
```

Or open each file and paste into the SQL Editor, top to bottom.

## Notes
- RLS is **on for every table**. The anon/auth client only sees rows the policy
  allows. The service-role key (server only) bypasses RLS for trusted jobs.
- Embeddings use `vector(768)` to match Gemini `text-embedding-004`.
- Auth: enable **Email OTP / Magic Link** and **Google** providers in
  Authentication → Providers. Set Site URL to `NEXT_PUBLIC_APP_URL`.
