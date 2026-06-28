-- ============================================================================
-- 07_lab_radiology.sql
-- Modules 16-19 (Laboratory, Test Explainer, Sample Collection, Report Tracking)
-- + Radiology.
-- ============================================================================

-- Lab catalog: which labs a hospital runs.
create table if not exists labs (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  branch_id   uuid references branches(id) on delete cascade,
  name        text not null,         -- Blood Lab, Microbiology, Pathology...
  type        text,                  -- blood, urine, microbiology, pathology, radiology
  floor_id    uuid references floors(id) on delete set null,
  room_id     uuid references rooms(id) on delete set null,
  is_active   boolean default true,
  created_at  timestamptz default now()
);

-- MODULE 16: Test definitions
create table if not exists lab_tests (
  id              uuid primary key default gen_random_uuid(),
  hospital_id     uuid not null references hospitals(id) on delete cascade,
  lab_id          uuid references labs(id) on delete set null,
  name            text not null,     -- CBC, Vitamin D, LFT...
  code            text,
  description     text,
  preparation     text,              -- "Fast for 8 hours"
  sample_type     text,              -- blood, urine, stool
  requires_fasting boolean default false,
  floor_label     text,
  room_label      text,
  price           numeric(10,2) default 0,
  normal_tat_hours int,              -- normal turnaround
  emergency_tat_hours int,
  reference_ranges jsonb default '{}'::jsonb,  -- {param:{min,max,unit}}
  created_at      timestamptz default now()
);
create index if not exists idx_labtests_name_trgm on lab_tests using gin (name gin_trgm_ops);

-- Test orders placed for a patient.
create table if not exists lab_orders (
  id            uuid primary key default gen_random_uuid(),
  hospital_id   uuid not null references hospitals(id) on delete cascade,
  patient_id    uuid not null references patients(id) on delete cascade,
  doctor_id     uuid references doctors(id) on delete set null,
  appointment_id uuid references appointments(id) on delete set null,
  test_id       uuid references lab_tests(id) on delete set null,
  status        report_status default 'ordered',
  sample_collected_at timestamptz,
  expected_ready_at timestamptz,
  price         numeric(10,2),
  created_at    timestamptz default now()
);
create index if not exists idx_laborders_patient on lab_orders(patient_id);

-- MODULE 19: Lab result values (structured, extracted or entered).
create table if not exists lab_results (
  id          uuid primary key default gen_random_uuid(),
  lab_order_id uuid not null references lab_orders(id) on delete cascade,
  patient_id  uuid not null references patients(id) on delete cascade,
  parameter   text not null,         -- Hemoglobin
  value       numeric,
  unit        text,
  ref_min     numeric,
  ref_max     numeric,
  flag        text,                  -- normal, high, low, critical
  recorded_at timestamptz default now()
);
create index if not exists idx_labresults_order on lab_results(lab_order_id);

-- Radiology studies (MRI, CT, X-Ray, ECG)
create table if not exists radiology_studies (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  patient_id  uuid not null references patients(id) on delete cascade,
  doctor_id   uuid references doctors(id) on delete set null,
  modality    text not null,         -- MRI, CT, XRAY, ECG, USG
  body_part   text,
  status      report_status default 'ordered',
  image_urls  jsonb default '[]'::jsonb,
  radiologist_notes text,
  created_at  timestamptz default now()
);
create index if not exists idx_radiology_patient on radiology_studies(patient_id);
