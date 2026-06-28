-- ============================================================================
-- 06_appointments_queue.sql
-- Modules 9 (Appointments), 11 (Queue), 10 (AI Symptom triage link).
-- ============================================================================

create table if not exists appointments (
  id              uuid primary key default gen_random_uuid(),
  hospital_id     uuid not null references hospitals(id) on delete cascade,
  branch_id       uuid references branches(id) on delete set null,
  patient_id      uuid not null references patients(id) on delete cascade,
  doctor_id       uuid references doctors(id) on delete set null,
  department_id   uuid references departments(id) on delete set null,
  booked_by       uuid references auth.users(id) on delete set null,
  type            appointment_type default 'online',
  status          appointment_status default 'requested',
  scheduled_at    timestamptz,
  duration_min    int default 15,
  reason          text,
  ai_recommended_department text,    -- from AI symptom analyzer (Module 10)
  ai_triage_urgency urgency_level,
  qr_code_url     text,              -- check-in QR (Module 9)
  meeting_url     text,              -- video consult link
  notes           text,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);
create index if not exists idx_appt_patient on appointments(patient_id);
create index if not exists idx_appt_doctor on appointments(doctor_id, scheduled_at);
create index if not exists idx_appt_hospital_date on appointments(hospital_id, scheduled_at);

-- MODULE 11: Queue Management (live token system)
create table if not exists queue_tokens (
  id            uuid primary key default gen_random_uuid(),
  hospital_id   uuid not null references hospitals(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete cascade,
  doctor_id     uuid references doctors(id) on delete set null,
  patient_id    uuid references patients(id) on delete set null,
  token_number  int not null,
  status        queue_status default 'waiting',
  estimated_wait_min int,
  doctor_delay_min int default 0,
  called_at     timestamptz,
  served_at     timestamptz,
  created_at    timestamptz default now()
);
create index if not exists idx_queue_doctor on queue_tokens(doctor_id, status);

-- Returns next available slots for a doctor on a given date (helper for UI/AI).
create or replace function public.doctor_booked_slots(p_doctor uuid, p_date date)
returns table(scheduled_at timestamptz, duration_min int)
language sql stable as $$
  select a.scheduled_at, a.duration_min
  from appointments a
  where a.doctor_id = p_doctor
    and a.scheduled_at::date = p_date
    and a.status not in ('cancelled','no_show');
$$;
