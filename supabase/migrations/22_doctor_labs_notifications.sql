-- ============================================================================
-- 22_doctor_labs_notifications.sql
-- Persistence for features added to the app UI this cycle:
--   * Doctor live availability toggle  -> doctors.is_available
--   * Find Labs (address / phone / tests) -> labs.address/phone/tests
--   * Notification types used by the app -> notification_type enum
--   * Doctor consultation notes -> consultation_notes table
-- Higher-numbered migration; never reorder. Safe to re-run.
-- ============================================================================

-- ---- Doctor live availability (separate from is_active = "listed") ---------
alter table doctors add column if not exists is_available boolean default true;

-- ---- Lab directory: address, contact, offered tests ------------------------
alter table labs add column if not exists address text;
alter table labs add column if not exists phone   text;
alter table labs add column if not exists tests   text[] default '{}';

-- ---- Notification types the app emits (reminder, prescription) -------------
-- Plain statements (NOT in a DO/PL block): ADD VALUE cannot run inside a
-- PL/pgSQL block. IF NOT EXISTS makes them idempotent (PG12+). On PG15/Supabase
-- these may run in the editor's implicit transaction since the new values are
-- not used elsewhere in this file.
alter type notification_type add value if not exists 'reminder';
alter type notification_type add value if not exists 'prescription';

-- ---- Doctor consultation notes (per visit) ---------------------------------
create table if not exists consultation_notes (
  id             uuid primary key default gen_random_uuid(),
  hospital_id    uuid references hospitals(id) on delete set null,
  patient_id     uuid not null references patients(id) on delete cascade,
  doctor_id      uuid references doctors(id) on delete set null,
  appointment_id uuid references appointments(id) on delete set null,
  note           text not null,
  diagnosis      text,
  created_by     uuid references auth.users(id) on delete set null,
  created_at     timestamptz default now()
);
create index if not exists idx_consult_notes_patient on consultation_notes(patient_id, created_at desc);

-- ---- RLS: patient-owned (owns_patient covers patient + same-hospital staff)-
alter table consultation_notes enable row level security;

drop policy if exists p_consult_notes_access on consultation_notes;
create policy p_consult_notes_access on consultation_notes for all
  using (public.owns_patient(patient_id))
  with check (public.owns_patient(patient_id));

-- ---- Seed: mark demo doctor available + give demo labs addresses -----------
update doctors set is_available = true
  where hospital_id = '11111111-1111-1111-1111-111111111111';
