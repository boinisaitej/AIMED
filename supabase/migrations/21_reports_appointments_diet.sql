-- ============================================================================
-- 21_reports_appointments_diet.sql
-- Cross-feature additions:
--   * Lab -> patient report delivery (lab tech sends a report to a profile).
--   * Doctor patient-view is a read concern (covered by existing RLS) — no DDL.
--   * "Questions to ask your doctor" persisted on report_analyses.
--   * Appointments: book "for whom" (a family member's profile).
--   * Diet plans: record the allergies the plan was made safe against.
-- Depends on 19_family_circle.sql (family_members) + 20 (nav) already applied.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Lab -> patient report delivery. A lab technician selects a patient profile
-- and releases a result/document to them (in-app notification + optional email).
-- ----------------------------------------------------------------------------
alter table lab_orders add column if not exists released_to_patient_at timestamptz;

create table if not exists report_deliveries (
  id            uuid primary key default gen_random_uuid(),
  hospital_id   uuid references hospitals(id) on delete set null,
  patient_id    uuid not null references patients(id) on delete cascade,
  lab_order_id  uuid references lab_orders(id) on delete set null,
  document_id   uuid references documents(id) on delete set null,
  radiology_study_id uuid references radiology_studies(id) on delete set null,
  delivered_by  uuid references auth.users(id) on delete set null,  -- lab tech / radiologist
  channel       text default 'in_app',     -- in_app, email
  message       text,
  delivered_at  timestamptz default now(),
  read_at       timestamptz
);
create index if not exists idx_report_deliveries_patient on report_deliveries(patient_id, delivered_at desc);
create index if not exists idx_report_deliveries_order on report_deliveries(lab_order_id);

-- ----------------------------------------------------------------------------
-- "Questions to ask your doctor" — produced by the report explainer so a
-- patient walks into the consult knowing what to clarify.
-- ----------------------------------------------------------------------------
alter table report_analyses
  add column if not exists questions_for_doctor jsonb default '[]'::jsonb;

-- ----------------------------------------------------------------------------
-- Appointments booked on behalf of a family member ("for whom").
-- patient_id stays the SUBJECT of the visit; these record who/what it is.
-- ----------------------------------------------------------------------------
alter table appointments
  add column if not exists family_member_id uuid references family_members(id) on delete set null;
alter table appointments
  add column if not exists booked_for_self boolean default true;
alter table appointments
  add column if not exists subject_relationship text;   -- self, child, spouse, parent...

-- ----------------------------------------------------------------------------
-- Diet plans: store the allergens the plan was generated to avoid, so the
-- record is auditable and re-generation stays consistent.
-- ----------------------------------------------------------------------------
alter table diet_plans add column if not exists allergies text[] default '{}';

-- ----------------------------------------------------------------------------
-- RLS for the new table (report_deliveries is patient-owned).
-- ----------------------------------------------------------------------------
alter table report_deliveries enable row level security;

drop policy if exists p_report_deliveries_access on report_deliveries;
create policy p_report_deliveries_access on report_deliveries for all
  using (public.owns_patient(patient_id))
  with check (public.owns_patient(patient_id)
         or (hospital_id is not null and public.is_member_of(hospital_id)));
