# Spec 02 — Database Architecture

Multi-tenant Postgres on Supabase. Migrations live in `supabase/migrations`
and run in numeric order. RLS is enabled on **every** table.

## Tenancy spine
`hospitals → branches → buildings → floors → rooms`; most domain tables carry
`hospital_id` (and often `branch_id`) for isolation.

## Table map (by domain)
| Domain | Tables |
|--------|--------|
| Tenancy | hospitals, branches, buildings, floors, rooms |
| Identity | profiles, user_roles |
| Org | departments, doctors, doctor_leaves, reception_counters, reception_staff |
| Patient | patients, medical_history, family_history, allergies, patient_insurance, emergency_contacts, vitals |
| Family Circle (mig 19) | family_groups, family_members, family_invitations, family_access_log |
| Scheduling | appointments (+`family_member_id`,`booked_for_self`,`subject_relationship`), queue_tokens |
| Diagnostics | labs (+`address`,`phone`,`tests[]`), lab_tests, lab_orders (+`released_to_patient_at`), lab_results, radiology_studies, report_deliveries |
| Pharmacy | medicines, prescriptions, prescription_items, medication_reminders |
| Records | documents, report_analyses (+`questions_for_doctor`), timeline_events, consultation_notes |
| Org | doctors (+`is_available`) |
| Finance | bills, bill_items, payments, insurance_claims |
| AI | ai_chat_sessions, ai_chat_messages, symptom_analyses, diet_plans (+`allergies`), nutrient_reference, risk_assessments, visit_preparations |
| RAG | kb_documents, kb_chunks (vector 768) |
| Engagement | notifications, nav_nodes, nav_edges, emergency_events, feedback, cms_content |
| Navigation Assistant (mig 20) | hospital_amenities, nav_qr_scans, nav_beacons, navigation_sessions, navigation_steps, nav_assistant_queries, journey_templates, journey_template_steps, patient_journeys, journey_stops |
| Ops | analytics_snapshots, audit_logs |

## Important design choices
- **Diet plans** store structured `meals` JSON where every meal has a clock
  `time` — satisfies the "diet plan time" requirement.
- **Health timeline** auto-populates via triggers on appointments, documents,
  prescriptions (`15_functions_triggers.sql`).
- **Report analyses** keep `extracted_values`, `abnormalities`,
  `emergency_flags`, and `comparison` so nothing the AI derives is lost.
- **RAG** uses `vector(768)` (Gemini `text-embedding-004`) + `ivfflat` index;
  `match_kb_chunks(hospital, embedding, k)` enforces tenant scope.

## RLS model
- Patients/family: access rows where they own/manage the `patient_id`
  (`owns_patient()`).
- Staff: access rows in a `hospital_id` they hold a non-patient role in
  (`is_member_of()`, `has_role()`).
- Super admin: full access (`is_super_admin()`).

## Adding a table (checklist)
1. Add `hospital_id` (and `patient_id` if clinical).
2. Create indexes for FK + common filters.
3. `alter table ... enable row level security;`
4. Add a policy (member-scoped or `owns_patient`).
5. If it should appear on the timeline, add a trigger.
