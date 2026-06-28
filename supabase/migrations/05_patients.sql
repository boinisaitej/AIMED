-- ============================================================================
-- 05_patients.sql
-- Patient Portal + Family Dashboard (Modules 24, 13) and clinical profile data.
-- ============================================================================

-- A patient record. A user can be linked (own account) or managed by a
-- family member (managed_by_user_id) for children / elderly (Module 24).
create table if not exists patients (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users(id) on delete set null,
  managed_by_user_id uuid references auth.users(id) on delete set null,
  hospital_id     uuid references hospitals(id) on delete set null,
  mrn             text,                  -- Medical Record Number (per hospital)
  full_name       text not null,
  gender          gender_type,
  date_of_birth   date,
  blood_group     blood_group default 'unknown',
  height_cm       numeric(5,1),
  weight_kg       numeric(5,1),
  phone           text,
  email           text,
  address         text,
  preferred_locale supported_locale default 'en',
  relationship    text,                  -- self, father, mother, child, grandparent...
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);
create index if not exists idx_patients_user on patients(user_id);
create index if not exists idx_patients_managed_by on patients(managed_by_user_id);

-- Medical history entries (chronic conditions, surgeries, etc.)
create table if not exists medical_history (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references patients(id) on delete cascade,
  condition   text not null,
  category    text,                  -- chronic, surgery, diagnosis, vaccination
  diagnosed_on date,
  notes       text,
  is_active   boolean default true,
  created_at  timestamptz default now()
);
create index if not exists idx_medhist_patient on medical_history(patient_id);

-- Family medical history (heritable risk context for AI risk prediction)
create table if not exists family_history (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references patients(id) on delete cascade,
  relation    text not null,         -- father, mother, sibling...
  condition   text not null,
  notes       text,
  created_at  timestamptz default now()
);

-- Allergies
create table if not exists allergies (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references patients(id) on delete cascade,
  allergen    text not null,
  reaction    text,
  severity    text,                  -- mild, moderate, severe
  created_at  timestamptz default now()
);

-- Insurance policies held by the patient
create table if not exists patient_insurance (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null references patients(id) on delete cascade,
  provider        text not null,
  policy_number   text,
  coverage_amount numeric(12,2),
  remaining_amount numeric(12,2),
  valid_from      date,
  valid_to        date,
  cashless        boolean default false,
  documents       jsonb default '[]'::jsonb,
  created_at      timestamptz default now()
);

-- Emergency contacts
create table if not exists emergency_contacts (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references patients(id) on delete cascade,
  name        text not null,
  relationship text,
  phone       text not null,
  is_primary  boolean default false,
  created_at  timestamptz default now()
);

-- Vitals (Module: Daily vitals / wearable-ready future feature)
create table if not exists vitals (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null references patients(id) on delete cascade,
  recorded_at     timestamptz default now(),
  heart_rate      int,
  systolic_bp     int,
  diastolic_bp    int,
  spo2            int,
  temperature_c   numeric(4,1),
  glucose_mg_dl   int,
  weight_kg       numeric(5,1),
  source          text default 'manual',  -- manual, wearable, lab
  notes           text
);
create index if not exists idx_vitals_patient on vitals(patient_id, recorded_at desc);
