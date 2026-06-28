-- ============================================================================
-- 08_pharmacy_medication.sql
-- Modules 21 (Pharmacy), 22 (Medication Intelligence), reminders.
-- ============================================================================

-- Medicine master catalog
create table if not exists medicines (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid references hospitals(id) on delete cascade,
  name        text not null,
  generic_name text,
  form        text,                  -- tablet, syrup, injection
  strength    text,                  -- "500mg"
  manufacturer text,
  price       numeric(10,2),
  in_stock    boolean default true,
  stock_qty   int default 0,
  counter_label text,                -- pharmacy counter
  floor_label text,
  created_at  timestamptz default now()
);
create index if not exists idx_medicines_name_trgm on medicines using gin (name gin_trgm_ops);

-- Prescriptions issued by doctors.
create table if not exists prescriptions (
  id            uuid primary key default gen_random_uuid(),
  hospital_id   uuid not null references hospitals(id) on delete cascade,
  patient_id    uuid not null references patients(id) on delete cascade,
  doctor_id     uuid references doctors(id) on delete set null,
  appointment_id uuid references appointments(id) on delete set null,
  notes         text,
  source_document_id uuid,           -- linked uploaded prescription (FK later)
  created_at    timestamptz default now()
);
create index if not exists idx_prescriptions_patient on prescriptions(patient_id);

-- Individual medicine lines on a prescription.
create table if not exists prescription_items (
  id            uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references prescriptions(id) on delete cascade,
  medicine_id   uuid references medicines(id) on delete set null,
  medicine_name text not null,
  dosage        text,                -- "1 tablet"
  frequency     text,                -- "twice a day"
  timing        text,                -- before_food / after_food
  duration_days int,
  -- AI-generated explanation (Module 22), cached per item.
  ai_purpose    text,
  ai_side_effects text,
  ai_interactions text,
  ai_missed_dose text,
  created_at    timestamptz default now()
);

-- Medication reminders / schedule (Module 27 + Pharmacy reminder).
create table if not exists medication_reminders (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null references patients(id) on delete cascade,
  prescription_item_id uuid references prescription_items(id) on delete cascade,
  medicine_name   text not null,
  time_of_day     time not null,     -- 20:00
  before_food     boolean,
  active          boolean default true,
  last_taken_at   timestamptz,
  created_at      timestamptz default now()
);
create index if not exists idx_medreminders_patient on medication_reminders(patient_id);
