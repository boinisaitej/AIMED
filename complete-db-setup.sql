-- ============================================================================
-- 00_extensions.sql
-- Run this FIRST. Enables required Postgres extensions.
-- ============================================================================

-- UUID generation
create extension if not exists "pgcrypto";

-- Vector similarity search for the AI Knowledge Base / RAG (Module 33)
-- and semantic search over reports & documents.
create extension if not exists "vector";

-- Trigram search for fuzzy doctor / medicine / test name lookups
create extension if not exists "pg_trgm";

-- Scheduling background jobs (reminders, follow-ups). Optional but recommended.
-- create extension if not exists "pg_cron";
-- ============================================================================
-- 01_enums.sql
-- Shared enumerated types used across the platform.
-- ============================================================================

do $$ begin
  -- App roles (Module: Roles)
  create type app_role as enum (
    'super_admin', 'hospital_admin', 'receptionist', 'doctor', 'nurse',
    'lab_technician', 'radiologist', 'pharmacist', 'billing_executive',
    'insurance_executive', 'patient', 'family_member', 'guest_visitor'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type gender_type as enum ('male', 'female', 'other', 'prefer_not_to_say');
exception when duplicate_object then null; end $$;

do $$ begin
  create type blood_group as enum ('A+','A-','B+','B-','AB+','AB-','O+','O-','unknown');
exception when duplicate_object then null; end $$;

do $$ begin
  create type appointment_status as enum (
    'requested','confirmed','checked_in','in_progress','completed',
    'cancelled','no_show','rescheduled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type appointment_type as enum (
    'online','walk_in','emergency','video_consultation','follow_up'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type queue_status as enum ('waiting','called','serving','done','skipped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type report_status as enum ('ordered','sample_collected','processing','testing','completed','ready','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type document_type as enum (
    'blood_report','ecg','mri','ct_scan','xray','prescription','lab_report',
    'discharge_summary','insurance','bill','invoice','certificate','consent_form','other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type bill_status as enum ('draft','pending','partially_paid','paid','refunded','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type insurance_status as enum ('not_applicable','pending','approved','rejected','partially_approved','cashless_active');
exception when duplicate_object then null; end $$;

do $$ begin
  create type urgency_level as enum ('routine','soon','urgent','emergency');
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_type as enum (
    'appointment','doctor_delay','medicine_reminder','follow_up','report_ready',
    'payment_due','emergency','general'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  -- Supported languages for multilingual + voice (Module 26)
  create type supported_locale as enum ('en','te','hi','ta','kn');
exception when duplicate_object then null; end $$;
-- ============================================================================
-- 02_tenancy.sql
-- Multi-tenant hospital structure (Modules 1-5):
-- hospitals -> branches -> buildings -> floors -> rooms
-- ============================================================================

-- MODULE 1: Multi Hospital Management
create table if not exists hospitals (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  slug            text unique not null,
  logo_url        text,
  address         text,
  city            text,
  state           text,
  country         text default 'India',
  pincode         text,
  phone           text,
  email           text,
  website         text,
  qr_code_url     text,
  theme           jsonb default '{"primary":"#2563eb"}'::jsonb,
  business_hours  jsonb default '{}'::jsonb,        -- {mon:{open,close}, ...}
  holidays        jsonb default '[]'::jsonb,        -- [{date,label}]
  emergency_numbers jsonb default '[]'::jsonb,
  supported_locales supported_locale[] default array['en','te','hi']::supported_locale[],
  default_locale  supported_locale default 'en',
  policies        text,
  is_active       boolean default true,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- MODULE 2: Branch Management
create table if not exists branches (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  name        text not null,
  code        text,
  address     text,
  city        text,
  phone       text,
  gps_lat     double precision,
  gps_lng     double precision,
  has_parking boolean default true,
  has_emergency boolean default true,
  is_active   boolean default true,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);
create index if not exists idx_branches_hospital on branches(hospital_id);

-- MODULE 3: Building Management
create table if not exists buildings (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  branch_id   uuid not null references branches(id) on delete cascade,
  name        text not null,         -- Main Block, Cancer Block, Heart Institute...
  floors_count int default 1,
  has_lift    boolean default true,
  has_stairs  boolean default true,
  created_at  timestamptz default now()
);
create index if not exists idx_buildings_branch on buildings(branch_id);

-- MODULE 4: Floor Builder
create table if not exists floors (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  building_id uuid not null references buildings(id) on delete cascade,
  level       int not null,          -- 0 = ground floor
  name        text,                  -- "Ground Floor"
  map_url     text,                  -- uploaded floor map image
  layout      jsonb default '[]'::jsonb,  -- [{type:'reception'|'lift'|'atm'|'mri'|..., x, y, label}]
  created_at  timestamptz default now()
);
create index if not exists idx_floors_building on floors(building_id);

-- MODULE 5: Room Management
create table if not exists rooms (
  id            uuid primary key default gen_random_uuid(),
  hospital_id   uuid not null references hospitals(id) on delete cascade,
  floor_id      uuid not null references floors(id) on delete cascade,
  room_number   text not null,
  department_id uuid,                -- FK added after departments table
  doctor_id     uuid,               -- FK added after doctors table
  capacity      int default 1,
  status        text default 'available',  -- available, occupied, maintenance
  gps_x         double precision,   -- indoor coordinate
  gps_y         double precision,
  qr_code_url   text,               -- scan-to-locate (Module 12)
  created_at    timestamptz default now()
);
create index if not exists idx_rooms_floor on rooms(floor_id);
-- ============================================================================
-- 03_users_roles.sql
-- Profiles linked to Supabase auth.users + multi-tenant role assignments.
-- (Roles module + Module 36 Security)
-- ============================================================================

-- One profile row per auth user.
create table if not exists profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  full_name    text,
  email        text,
  phone        text,
  avatar_url   text,
  gender       gender_type,
  date_of_birth date,
  preferred_locale supported_locale default 'en',
  created_at   timestamptz default now(),
  updated_at   timestamptz default now()
);

-- A user can hold roles in one or more hospitals (multi-tenant membership).
-- patient/family roles may have hospital_id null (global patient account).
create table if not exists user_roles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  hospital_id uuid references hospitals(id) on delete cascade,
  branch_id   uuid references branches(id) on delete set null,
  role        app_role not null,
  is_active   boolean default true,
  created_at  timestamptz default now(),
  unique (user_id, hospital_id, role)
);
create index if not exists idx_user_roles_user on user_roles(user_id);
create index if not exists idx_user_roles_hospital on user_roles(hospital_id);

-- ----------------------------------------------------------------------------
-- Helper functions used throughout RLS policies.
-- ----------------------------------------------------------------------------

-- Does the current user hold ANY active role in this hospital?
create or replace function public.is_member_of(p_hospital uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles ur
    where ur.user_id = auth.uid()
      and ur.hospital_id = p_hospital
      and ur.is_active
  );
$$;

-- Does the current user hold one of the given roles in this hospital?
create or replace function public.has_role(p_hospital uuid, p_roles app_role[])
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles ur
    where ur.user_id = auth.uid()
      and (ur.hospital_id = p_hospital or ur.role = 'super_admin')
      and ur.role = any(p_roles)
      and ur.is_active
  );
$$;

-- Is the current user a super admin (platform owner)?
create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'super_admin' and ur.is_active
  );
$$;

-- ----------------------------------------------------------------------------
-- Auto-create a profile when a new auth user signs up.
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email))
  on conflict (id) do nothing;

  -- Default every new signup to a patient role (no hospital scope yet).
  insert into public.user_roles (user_id, role, hospital_id)
  values (new.id, 'patient', null)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
-- ============================================================================
-- 04_departments_doctors.sql
-- Modules 7 (Doctor Management) & 8 (Department Management) + Reception (6).
-- ============================================================================

-- MODULE 8: Department Management
create table if not exists departments (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  branch_id   uuid references branches(id) on delete cascade,
  name        text not null,          -- Cardiology, Neurology, ENT...
  description text,
  icon        text,
  floor_id    uuid references floors(id) on delete set null,
  is_active   boolean default true,
  created_at  timestamptz default now()
);
create index if not exists idx_departments_hospital on departments(hospital_id);

-- MODULE 7: Doctor Management
create table if not exists doctors (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users(id) on delete set null,
  hospital_id     uuid not null references hospitals(id) on delete cascade,
  branch_id       uuid references branches(id) on delete set null,
  department_id   uuid references departments(id) on delete set null,
  full_name       text not null,
  specialization  text,
  qualifications  text,                  -- "MBBS, MD"
  experience_years int,
  languages       supported_locale[] default array['en']::supported_locale[],
  registration_no text,
  cabin_room_id   uuid references rooms(id) on delete set null,
  consultation_fee numeric(10,2) default 0,
  appointment_duration_min int default 15,
  working_hours   jsonb default '{}'::jsonb,   -- {mon:[{start,end}], ...}
  break_time      jsonb default '[]'::jsonb,
  emergency_available boolean default false,
  telemedicine_enabled boolean default true,
  bio             text,
  photo_url       text,
  rating          numeric(2,1) default 0,
  is_active       boolean default true,
  created_at      timestamptz default now()
);
create index if not exists idx_doctors_hospital on doctors(hospital_id);
create index if not exists idx_doctors_department on doctors(department_id);
create index if not exists idx_doctors_name_trgm on doctors using gin (full_name gin_trgm_ops);

-- Doctor leave calendar (Module 7)
create table if not exists doctor_leaves (
  id         uuid primary key default gen_random_uuid(),
  doctor_id  uuid not null references doctors(id) on delete cascade,
  start_date date not null,
  end_date   date not null,
  reason     text,
  created_at timestamptz default now()
);

-- MODULE 6: Reception Management
create table if not exists reception_counters (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  branch_id   uuid references branches(id) on delete cascade,
  name        text not null,             -- Reception A, Insurance, VIP...
  type        text default 'general',    -- general, insurance, emergency, international, vip
  floor_id    uuid references floors(id) on delete set null,
  departments_handled uuid[] default '{}',
  working_hours jsonb default '{}'::jsonb,
  is_active   boolean default true,
  created_at  timestamptz default now()
);

-- staff assigned to counters
create table if not exists reception_staff (
  id          uuid primary key default gen_random_uuid(),
  counter_id  uuid not null references reception_counters(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  staff_name  text,
  created_at  timestamptz default now()
);

-- Now wire deferred FKs from rooms -> departments/doctors.
do $$ begin
  alter table rooms
    add constraint fk_rooms_department foreign key (department_id) references departments(id) on delete set null;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table rooms
    add constraint fk_rooms_doctor foreign key (doctor_id) references doctors(id) on delete set null;
exception when duplicate_object then null; end $$;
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
-- ============================================================================
-- 09_records_documents.sql
-- Modules 20 (AI Report Explainer), 34 (Digital Documents), 23 (Health Timeline).
-- Stores every uploaded file + the AI's structured analysis of it.
-- ============================================================================

-- Every uploaded medical file. Binary lives in Supabase Storage; this row
-- holds metadata + the storage path.
create table if not exists documents (
  id            uuid primary key default gen_random_uuid(),
  hospital_id   uuid references hospitals(id) on delete set null,
  patient_id    uuid not null references patients(id) on delete cascade,
  uploaded_by   uuid references auth.users(id) on delete set null,
  type          document_type default 'other',
  title         text,
  storage_path  text not null,        -- bucket path in Supabase Storage
  mime_type     text,
  file_size     int,
  document_date date,                 -- date on the report itself
  is_emergency  boolean default false,
  created_at    timestamptz default now()
);
create index if not exists idx_documents_patient on documents(patient_id, document_date desc);

-- AI analysis of an uploaded report (Module 20). One row per analysis run.
create table if not exists report_analyses (
  id            uuid primary key default gen_random_uuid(),
  document_id   uuid not null references documents(id) on delete cascade,
  patient_id    uuid not null references patients(id) on delete cascade,
  locale        supported_locale default 'en',
  summary       text,                 -- plain-language summary
  extracted_values jsonb default '[]'::jsonb,  -- [{name,value,unit,ref,flag}]
  abnormalities jsonb default '[]'::jsonb,      -- highlighted out-of-range items
  explained_terms jsonb default '[]'::jsonb,
  possible_risks jsonb default '[]'::jsonb,
  suggested_followups jsonb default '[]'::jsonb,
  comparison    jsonb default '{}'::jsonb,       -- vs previous report
  urgency       urgency_level default 'routine',
  emergency_flags jsonb default '[]'::jsonb,     -- dangerous values (Emergency Mode)
  model         text,
  created_at    timestamptz default now()
);
create index if not exists idx_report_analyses_patient on report_analyses(patient_id);

-- Wire deferred FK: prescriptions.source_document_id
do $$ begin
  alter table prescriptions
    add constraint fk_prescriptions_document foreign key (source_document_id)
    references documents(id) on delete set null;
exception when duplicate_object then null; end $$;

-- MODULE 23: Unified health timeline. Events are denormalized for fast reads;
-- populated by triggers (see 90_functions_triggers.sql) from appointments,
-- documents, prescriptions, lab orders, vaccinations, surgeries.
create table if not exists timeline_events (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references patients(id) on delete cascade,
  event_type  text not null,        -- appointment, report, prescription, surgery, vaccination, lab, visit
  title       text not null,
  description text,
  event_date  timestamptz not null,
  ref_table   text,                 -- source table
  ref_id      uuid,                 -- source row id
  icon        text,
  created_at  timestamptz default now()
);
create index if not exists idx_timeline_patient on timeline_events(patient_id, event_date desc);
-- ============================================================================
-- 10_billing_insurance.sql
-- Modules 14 (Billing), 15 (Insurance), 13 (Registration).
-- ============================================================================

create table if not exists bills (
  id            uuid primary key default gen_random_uuid(),
  hospital_id   uuid not null references hospitals(id) on delete cascade,
  patient_id    uuid not null references patients(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  bill_number   text,
  status        bill_status default 'pending',
  subtotal      numeric(12,2) default 0,
  gst_amount    numeric(12,2) default 0,
  discount      numeric(12,2) default 0,
  insurance_covered numeric(12,2) default 0,
  total         numeric(12,2) default 0,
  amount_paid   numeric(12,2) default 0,
  amount_due    numeric(12,2) default 0,
  insurance_status insurance_status default 'not_applicable',
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);
create index if not exists idx_bills_patient on bills(patient_id);

create table if not exists bill_items (
  id          uuid primary key default gen_random_uuid(),
  bill_id     uuid not null references bills(id) on delete cascade,
  category    text not null,        -- consultation, lab, medicine, radiology, room
  description text,
  quantity    int default 1,
  unit_price  numeric(12,2) default 0,
  gst_percent numeric(5,2) default 0,
  amount      numeric(12,2) default 0
);

create table if not exists payments (
  id          uuid primary key default gen_random_uuid(),
  bill_id     uuid not null references bills(id) on delete cascade,
  amount      numeric(12,2) not null,
  method      text,                 -- cash, card, upi, insurance
  reference   text,
  paid_at     timestamptz default now()
);

-- Insurance claims (Module 15)
create table if not exists insurance_claims (
  id              uuid primary key default gen_random_uuid(),
  hospital_id     uuid not null references hospitals(id) on delete cascade,
  patient_id      uuid not null references patients(id) on delete cascade,
  bill_id         uuid references bills(id) on delete set null,
  insurance_id    uuid references patient_insurance(id) on delete set null,
  status          insurance_status default 'pending',
  claimed_amount  numeric(12,2),
  approved_amount numeric(12,2),
  documents_needed jsonb default '[]'::jsonb,
  cashless        boolean default false,
  notes           text,
  created_at      timestamptz default now()
);
-- ============================================================================
-- 11_ai_diet_lifestyle.sql
-- AI conversational + clinical-decision support:
--  Module 10 Symptom Analyzer, Module 25/26 Chatbot+Voice history,
--  Lifestyle Coach (diet/exercise/sleep/water), Health Risk Prediction,
--  Doctor Visit Preparation, AI-for-Doctors summaries.
-- ============================================================================

-- Chat sessions + messages (chatbot + voice assistant share this).
create table if not exists ai_chat_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete cascade,
  patient_id  uuid references patients(id) on delete set null,
  hospital_id uuid references hospitals(id) on delete set null,
  title       text,
  locale      supported_locale default 'en',
  channel     text default 'chat',  -- chat | voice
  created_at  timestamptz default now()
);

create table if not exists ai_chat_messages (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references ai_chat_sessions(id) on delete cascade,
  role        text not null,        -- user | assistant | system
  content     text not null,
  locale      supported_locale default 'en',
  audio_url   text,                 -- TTS output cached (voice mode)
  meta        jsonb default '{}'::jsonb,
  created_at  timestamptz default now()
);
create index if not exists idx_chatmsgs_session on ai_chat_messages(session_id, created_at);

-- MODULE 10: Symptom analyzer sessions
create table if not exists symptom_analyses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,
  patient_id    uuid references patients(id) on delete set null,
  locale        supported_locale default 'en',
  complaint     text not null,        -- "chest pain and dizziness"
  followup_qa   jsonb default '[]'::jsonb,  -- [{q,a}]
  possible_causes jsonb default '[]'::jsonb,
  recommended_department text,
  urgency       urgency_level default 'routine',
  advice        text,
  created_at    timestamptz default now()
);

-- LIFESTYLE COACH: diet / nutrition plans.
-- Generated from the patient's conditions (diabetes, cholesterol, vitamin
-- deficiency, weight, age) with per-meal timing.
create table if not exists diet_plans (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null references patients(id) on delete cascade,
  created_by      uuid references auth.users(id) on delete set null,
  locale          supported_locale default 'en',
  based_on        jsonb default '{}'::jsonb,   -- {conditions:[], bmi, age, deficiencies:[]}
  goal            text,                         -- weight_loss, sugar_control, ...
  daily_calories  int,
  macros          jsonb default '{}'::jsonb,    -- {protein_g, carbs_g, fat_g}
  water_goal_ml   int,
  sleep_hours     numeric(3,1),
  -- structured per-meal plan WITH timing (user requirement):
  -- [{meal:'breakfast', time:'08:00', items:[{food, qty, calories, nutrients}], notes}]
  meals           jsonb default '[]'::jsonb,
  exercise_plan   jsonb default '[]'::jsonb,    -- [{activity, duration_min, time, days}]
  foods_to_avoid  jsonb default '[]'::jsonb,
  foods_to_prefer jsonb default '[]'::jsonb,
  supplements     jsonb default '[]'::jsonb,
  notes           text,
  is_active       boolean default true,
  created_at      timestamptz default now()
);
create index if not exists idx_dietplans_patient on diet_plans(patient_id, created_at desc);

-- Nutrient reference table (used to compute/explain nutrient targets).
create table if not exists nutrient_reference (
  id          uuid primary key default gen_random_uuid(),
  condition   text,                 -- diabetes, hypertension, anemia, vit_d_deficiency...
  nutrient    text not null,        -- fiber, sodium, iron, vitamin_d, protein...
  guidance    text not null,        -- "Increase soluble fiber to 25-30g/day"
  target_value text,
  recommended_foods text[],
  avoid_foods text[],
  locale      supported_locale default 'en'
);

-- HEALTH RISK PREDICTION (diabetes / heart / hypertension / fatty liver)
create table if not exists risk_assessments (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references patients(id) on delete cascade,
  locale      supported_locale default 'en',
  risks       jsonb default '[]'::jsonb,  -- [{name, score, level, drivers:[], advice}]
  generated_from jsonb default '{}'::jsonb,
  created_at  timestamptz default now()
);

-- DOCTOR VISIT PREPARATION + AI-FOR-DOCTORS pre-visit summary (Modules 31, "Doctor Visit Preparation")
create table if not exists visit_preparations (
  id            uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete cascade,
  patient_id    uuid not null references patients(id) on delete cascade,
  locale        supported_locale default 'en',
  questions_to_ask jsonb default '[]'::jsonb,
  concerns      jsonb default '[]'::jsonb,
  report_highlights jsonb default '[]'::jsonb,
  medication_changes jsonb default '[]'::jsonb,
  doctor_summary text,              -- summary the doctor sees before patient enters
  created_at    timestamptz default now()
);
-- ============================================================================
-- 12_rag_knowledge.sql
-- Module 33: AI Hospital Knowledge Base (RAG). Each hospital uploads policy
-- documents; we chunk + embed them so the AI answers ONLY from that hospital's
-- material. Uses pgvector. text-embedding-004 returns 768-dim vectors.
-- ============================================================================

create table if not exists kb_documents (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  title       text not null,
  category    text,                 -- policy, insurance_rules, lab_instructions, floor_map...
  storage_path text,
  source_text text,
  created_at  timestamptz default now()
);

create table if not exists kb_chunks (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  document_id uuid not null references kb_documents(id) on delete cascade,
  chunk_index int not null,
  content     text not null,
  embedding   vector(768),
  created_at  timestamptz default now()
);
-- Approximate nearest-neighbour index for fast semantic search.
create index if not exists idx_kb_chunks_embedding
  on kb_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);
create index if not exists idx_kb_chunks_hospital on kb_chunks(hospital_id);

-- Semantic search scoped to a single hospital (tenant isolation enforced here
-- AND by RLS). Returns the most relevant chunks for a query embedding.
create or replace function public.match_kb_chunks(
  p_hospital uuid,
  p_query_embedding vector(768),
  p_match_count int default 6
)
returns table (id uuid, content text, similarity float)
language sql stable as $$
  select c.id, c.content,
         1 - (c.embedding <=> p_query_embedding) as similarity
  from kb_chunks c
  where c.hospital_id = p_hospital
  order by c.embedding <=> p_query_embedding
  limit p_match_count;
$$;
-- ============================================================================
-- 13_notifications_navigation.sql
-- Modules 27 (Notifications), 12 (Indoor Navigation), 28 (Emergency).
-- ============================================================================

-- MODULE 27: In-app + email notifications (no paid SMS/WhatsApp).
create table if not exists notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  hospital_id uuid references hospitals(id) on delete set null,
  type        notification_type default 'general',
  title       text not null,
  body        text,
  data        jsonb default '{}'::jsonb,
  locale      supported_locale default 'en',
  is_read     boolean default false,
  email_sent  boolean default false,
  created_at  timestamptz default now()
);
create index if not exists idx_notifications_user on notifications(user_id, is_read, created_at desc);

-- MODULE 12: Indoor navigation graph. Nodes (POIs) + edges between them per floor.
create table if not exists nav_nodes (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  floor_id    uuid not null references floors(id) on delete cascade,
  label       text not null,        -- "MRI", "Reception", "Lift A"
  kind        text,                 -- reception, lift, lab, pharmacy, room, exit...
  x           double precision,
  y           double precision,
  qr_code     text                  -- value encoded in the floor QR sticker
);
create index if not exists idx_navnodes_floor on nav_nodes(floor_id);

create table if not exists nav_edges (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  from_node   uuid not null references nav_nodes(id) on delete cascade,
  to_node     uuid not null references nav_nodes(id) on delete cascade,
  distance    double precision default 1,
  is_accessible boolean default true   -- lift vs stairs routing
);

-- MODULE 28: Emergency events
create table if not exists emergency_events (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid references hospitals(id) on delete set null,
  patient_id  uuid references patients(id) on delete set null,
  triggered_by uuid references auth.users(id) on delete set null,
  status      text default 'active', -- active, dispatched, resolved
  location    text,
  critical_info jsonb default '{}'::jsonb,  -- blood group, allergies, conditions
  ambulance_requested boolean default false,
  nearest_er  text,
  created_at  timestamptz default now(),
  resolved_at timestamptz
);
-- ============================================================================
-- 14_feedback_cms_audit.sql
-- Modules 29 (Feedback), 30 (Analytics), 35 (Hospital CMS), 36 (Audit/Security).
-- ============================================================================

-- MODULE 29: Feedback / reviews
create table if not exists feedback (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  patient_id  uuid references patients(id) on delete set null,
  target      text not null,        -- doctor, reception, lab, hospital, cleanliness, waiting_time
  target_id   uuid,
  rating      int check (rating between 1 and 5),
  comment     text,
  ai_sentiment text,                -- positive, neutral, negative (AI summarized)
  created_at  timestamptz default now()
);

-- MODULE 35: Hospital CMS — editable content blocks (banners, announcements,
-- health camps, holiday notices, offers, events) without code changes.
create table if not exists cms_content (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  kind        text not null,        -- banner, announcement, health_camp, holiday, offer, event
  title       text,
  body        text,
  image_url   text,
  starts_at   timestamptz,
  ends_at     timestamptz,
  is_published boolean default true,
  locale      supported_locale default 'en',
  created_at  timestamptz default now()
);
create index if not exists idx_cms_hospital on cms_content(hospital_id, kind);

-- MODULE 30: precomputed analytics snapshots (also queryable live).
create table if not exists analytics_snapshots (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  snapshot_date date not null,
  metrics     jsonb default '{}'::jsonb,  -- appointments, revenue, utilization...
  ai_insights text,
  created_at  timestamptz default now(),
  unique (hospital_id, snapshot_date)
);

-- MODULE 36: Audit log for security/compliance.
create table if not exists audit_logs (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid references hospitals(id) on delete set null,
  user_id     uuid references auth.users(id) on delete set null,
  action      text not null,        -- viewed_report, updated_patient, login...
  entity      text,
  entity_id   uuid,
  ip_address  text,
  metadata    jsonb default '{}'::jsonb,
  created_at  timestamptz default now()
);
create index if not exists idx_audit_hospital on audit_logs(hospital_id, created_at desc);
-- ============================================================================
-- 15_functions_triggers.sql
-- Cross-cutting triggers: updated_at maintenance + auto health-timeline (M23).
-- ============================================================================

-- Generic updated_at touch.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

do $$
declare t text;
begin
  foreach t in array array['hospitals','branches','profiles','patients','appointments','bills'] loop
    execute format('drop trigger if exists trg_touch_%1$s on %1$s;', t);
    execute format('create trigger trg_touch_%1$s before update on %1$s
                    for each row execute function public.touch_updated_at();', t);
  end loop;
end $$;

-- ---- Health timeline auto-population (Module 23) ----------------------------
create or replace function public.tl_from_appointment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into timeline_events(patient_id, event_type, title, description, event_date, ref_table, ref_id, icon)
  values (new.patient_id, 'appointment',
          'Appointment booked',
          coalesce(new.reason,'Consultation'),
          coalesce(new.scheduled_at, now()), 'appointments', new.id, 'calendar')
  on conflict do nothing;
  return new;
end; $$;

drop trigger if exists trg_tl_appointment on appointments;
create trigger trg_tl_appointment after insert on appointments
  for each row execute function public.tl_from_appointment();

create or replace function public.tl_from_document()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into timeline_events(patient_id, event_type, title, description, event_date, ref_table, ref_id, icon)
  values (new.patient_id, 'report', coalesce(new.title, new.type::text),
          'Document uploaded', coalesce(new.document_date::timestamptz, now()),
          'documents', new.id, 'file-text')
  on conflict do nothing;
  return new;
end; $$;

drop trigger if exists trg_tl_document on documents;
create trigger trg_tl_document after insert on documents
  for each row execute function public.tl_from_document();

create or replace function public.tl_from_prescription()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into timeline_events(patient_id, event_type, title, description, event_date, ref_table, ref_id, icon)
  values (new.patient_id, 'prescription', 'New prescription', new.notes, now(),
          'prescriptions', new.id, 'pill')
  on conflict do nothing;
  return new;
end; $$;

drop trigger if exists trg_tl_prescription on prescriptions;
create trigger trg_tl_prescription after insert on prescriptions
  for each row execute function public.tl_from_prescription();

-- BMI helper used by diet/risk features.
create or replace function public.calc_bmi(weight_kg numeric, height_cm numeric)
returns numeric language sql immutable as $$
  select case when height_cm is null or height_cm = 0 then null
              else round(weight_kg / ((height_cm/100.0)^2), 1) end;
$$;
-- ============================================================================
-- 16_rls_policies.sql  (Module 36: Row Level Security, multi-tenant isolation)
-- Run AFTER all tables exist. Enables RLS and defines access policies.
--
-- Model:
--   * Patients (and family managers) can read/write THEIR OWN clinical data.
--   * Hospital staff can access data belonging to THEIR hospital.
--   * Super admin can access everything.
-- ============================================================================

-- Does the current user own / manage this patient row?
create or replace function public.owns_patient(p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from patients p
    where p.id = p_patient
      and (p.user_id = auth.uid() or p.managed_by_user_id = auth.uid())
  )
  or public.is_super_admin()
  or exists (  -- staff in the same hospital as the patient
    select 1 from patients p
    join user_roles ur on ur.hospital_id = p.hospital_id
    where p.id = p_patient and ur.user_id = auth.uid() and ur.is_active
      and ur.role <> 'patient'
  );
$$;

-- Helper to enable RLS + a permissive base for a set of tables.
do $$
declare t text;
begin
  foreach t in array array[
    'hospitals','branches','buildings','floors','rooms',
    'profiles','user_roles','departments','doctors','doctor_leaves',
    'reception_counters','reception_staff',
    'patients','medical_history','family_history','allergies',
    'patient_insurance','emergency_contacts','vitals',
    'appointments','queue_tokens',
    'labs','lab_tests','lab_orders','lab_results','radiology_studies',
    'medicines','prescriptions','prescription_items','medication_reminders',
    'documents','report_analyses','timeline_events',
    'bills','bill_items','payments','insurance_claims',
    'ai_chat_sessions','ai_chat_messages','symptom_analyses','diet_plans',
    'nutrient_reference','risk_assessments','visit_preparations',
    'kb_documents','kb_chunks','notifications','nav_nodes','nav_edges',
    'emergency_events','feedback','cms_content','analytics_snapshots','audit_logs'
  ] loop
    execute format('alter table %I enable row level security;', t);
  end loop;
end $$;

-- ---- profiles: self only ---------------------------------------------------
drop policy if exists p_profiles_self on profiles;
create policy p_profiles_self on profiles
  for all using (id = auth.uid() or public.is_super_admin())
  with check (id = auth.uid() or public.is_super_admin());

-- ---- user_roles: read own; super admin manages ----------------------------
drop policy if exists p_userroles_read on user_roles;
create policy p_userroles_read on user_roles
  for select using (user_id = auth.uid() or public.is_super_admin()
    or public.has_role(hospital_id, array['hospital_admin']::app_role[]));
drop policy if exists p_userroles_admin on user_roles;
create policy p_userroles_admin on user_roles
  for all using (public.is_super_admin()
    or public.has_role(hospital_id, array['hospital_admin']::app_role[]))
  with check (public.is_super_admin()
    or public.has_role(hospital_id, array['hospital_admin']::app_role[]));

-- ---- hospitals: members read; super admin writes; published is public read -
drop policy if exists p_hospitals_read on hospitals;
create policy p_hospitals_read on hospitals
  for select using (true);  -- public directory of hospitals
drop policy if exists p_hospitals_write on hospitals;
create policy p_hospitals_write on hospitals
  for all using (public.is_super_admin()
    or public.has_role(id, array['hospital_admin']::app_role[]))
  with check (public.is_super_admin()
    or public.has_role(id, array['hospital_admin']::app_role[]));

-- ---- Hospital-scoped structural tables: members of hospital_id -------------
do $$
declare t text;
begin
  foreach t in array array[
    'branches','buildings','floors','rooms','departments','doctors',
    'reception_counters','labs','lab_tests','medicines','nav_nodes','nav_edges',
    'cms_content','kb_documents','kb_chunks','analytics_snapshots'
  ] loop
    execute format($f$
      drop policy if exists p_%1$s_read on %1$s;
      create policy p_%1$s_read on %1$s for select
        using (true);
      drop policy if exists p_%1$s_write on %1$s;
      create policy p_%1$s_write on %1$s for all
        using (public.is_member_of(hospital_id) and public.has_role(hospital_id,
               array['hospital_admin','receptionist','doctor','lab_technician','radiologist','pharmacist']::app_role[]))
        with check (public.is_member_of(hospital_id));
    $f$, t);
  end loop;
end $$;

-- ---- doctor_leaves: staff in same hospital as doctor ----------------------
drop policy if exists p_doctorleaves_access on doctor_leaves;
create policy p_doctorleaves_access on doctor_leaves for all
  using (public.is_super_admin()
    or (public.is_member_of((select hospital_id from doctors where id = doctor_id))))
  with check (public.is_super_admin()
    or (public.is_member_of((select hospital_id from doctors where id = doctor_id))));

-- ---- prescription_items: access via prescription.patient_id ----------------
drop policy if exists p_prescriptionitems_access on prescription_items;
create policy p_prescriptionitems_access on prescription_items for all
  using (public.owns_patient((select patient_id from prescriptions where id = prescription_id)))
  with check (public.owns_patient((select patient_id from prescriptions where id = prescription_id)));

-- ---- Patient-owned clinical tables (owns_patient) --------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'patients','medical_history','family_history','allergies','patient_insurance',
    'emergency_contacts','vitals','appointments','lab_orders','lab_results',
    'radiology_studies','prescriptions','medication_reminders',
    'documents','report_analyses','timeline_events','bills','bill_items',
    'insurance_claims','symptom_analyses','diet_plans','risk_assessments',
    'visit_preparations','feedback'
  ] loop
    if t = 'patients' then
      execute $f$
        drop policy if exists p_patients_access on patients;
        create policy p_patients_access on patients for all
          using (user_id = auth.uid() or managed_by_user_id = auth.uid()
                 or public.is_super_admin()
                 or (hospital_id is not null and public.is_member_of(hospital_id)))
          with check (user_id = auth.uid() or managed_by_user_id = auth.uid()
                 or public.is_super_admin()
                 or (hospital_id is not null and public.is_member_of(hospital_id)));
      $f$;
    else
      execute format($f$
        drop policy if exists p_%1$s_access on %1$s;
        create policy p_%1$s_access on %1$s for all
          using (public.owns_patient(patient_id))
          with check (public.owns_patient(patient_id));
      $f$, t);
    end if;
  end loop;
end $$;

-- ---- queue_tokens, bill_items, payments (joined ownership) -----------------
drop policy if exists p_queue_access on queue_tokens;
create policy p_queue_access on queue_tokens for all
  using (public.is_member_of(hospital_id) or public.owns_patient(patient_id))
  with check (public.is_member_of(hospital_id) or public.owns_patient(patient_id));

drop policy if exists p_billitems_access on bill_items;
create policy p_billitems_access on bill_items for all
  using (exists (select 1 from bills b where b.id = bill_id and public.owns_patient(b.patient_id)))
  with check (exists (select 1 from bills b where b.id = bill_id and public.owns_patient(b.patient_id)));

drop policy if exists p_payments_access on payments;
create policy p_payments_access on payments for all
  using (exists (select 1 from bills b where b.id = bill_id and public.owns_patient(b.patient_id)))
  with check (exists (select 1 from bills b where b.id = bill_id and public.owns_patient(b.patient_id)));

-- ---- AI chat (owner = user_id) --------------------------------------------
drop policy if exists p_chatsessions_access on ai_chat_sessions;
create policy p_chatsessions_access on ai_chat_sessions for all
  using (user_id = auth.uid() or public.is_super_admin())
  with check (user_id = auth.uid());
drop policy if exists p_chatmsgs_access on ai_chat_messages;
create policy p_chatmsgs_access on ai_chat_messages for all
  using (exists (select 1 from ai_chat_sessions s where s.id = session_id and s.user_id = auth.uid()))
  with check (exists (select 1 from ai_chat_sessions s where s.id = session_id and s.user_id = auth.uid()));

-- ---- notifications (own) ---------------------------------------------------
drop policy if exists p_notifications_access on notifications;
create policy p_notifications_access on notifications for all
  using (user_id = auth.uid() or public.is_super_admin())
  with check (user_id = auth.uid() or public.is_super_admin());

-- ---- reception_staff, emergency_events, audit_logs ------------------------
drop policy if exists p_recstaff_access on reception_staff;
create policy p_recstaff_access on reception_staff for select using (true);

drop policy if exists p_emergency_access on emergency_events;
create policy p_emergency_access on emergency_events for all
  using (triggered_by = auth.uid() or public.is_super_admin()
         or (hospital_id is not null and public.is_member_of(hospital_id)))
  with check (true);

drop policy if exists p_audit_read on audit_logs;
create policy p_audit_read on audit_logs for select
  using (public.is_super_admin() or public.has_role(hospital_id, array['hospital_admin']::app_role[]));
drop policy if exists p_audit_insert on audit_logs;
create policy p_audit_insert on audit_logs for insert with check (true);

-- ---- nutrient_reference: public read --------------------------------------
drop policy if exists p_nutrient_read on nutrient_reference;
create policy p_nutrient_read on nutrient_reference for select using (true);
-- ============================================================================
-- 17_storage_buckets.sql
-- Supabase Storage buckets for medical files + RLS on storage.objects.
-- (Module 36: Encrypted Files / Secure Report Sharing)
-- ============================================================================

insert into storage.buckets (id, name, public)
values
  ('medical-documents', 'medical-documents', false),
  ('radiology-images',  'radiology-images',  false),
  ('hospital-assets',   'hospital-assets',   true),   -- logos, banners
  ('kb-documents',      'kb-documents',       false), -- RAG source files
  ('voice-audio',       'voice-audio',        false)  -- TTS output cache
on conflict (id) do nothing;

-- Private medical files: a user may access objects under a folder named with
-- their own auth uid  (path convention: <auth_uid>/<patient_id>/<file>).
drop policy if exists p_storage_med_read on storage.objects;
create policy p_storage_med_read on storage.objects for select
  using (
    bucket_id in ('medical-documents','radiology-images','voice-audio')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists p_storage_med_write on storage.objects;
create policy p_storage_med_write on storage.objects for insert
  with check (
    bucket_id in ('medical-documents','radiology-images','voice-audio')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists p_storage_med_delete on storage.objects;
create policy p_storage_med_delete on storage.objects for delete
  using (
    bucket_id in ('medical-documents','radiology-images','voice-audio')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Public hospital assets: anyone can read.
drop policy if exists p_storage_assets_read on storage.objects;
create policy p_storage_assets_read on storage.objects for select
  using (bucket_id = 'hospital-assets');
-- ============================================================================
-- 18_seed.sql
-- Demo data so the app is explorable immediately. Safe to re-run.
-- ============================================================================

-- Demo hospital
insert into hospitals (id, name, slug, city, state, phone, email,
  supported_locales, default_locale, emergency_numbers)
values (
  '11111111-1111-1111-1111-111111111111',
  'Apollo Corporate Hospital', 'apollo-hyd', 'Hyderabad', 'Telangana',
  '+91-40-1234-5678', 'info@apollo-hyd.example',
  array['en','te','hi','ta','kn']::supported_locale[], 'en',
  '[{"label":"Ambulance","number":"108"},{"label":"Emergency","number":"+91-40-9999-0000"}]'::jsonb
) on conflict (id) do nothing;

-- Branch + building + floor
insert into branches (id, hospital_id, name, code, city)
values ('22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111', 'Gachibowli Branch', 'GCH', 'Hyderabad')
on conflict (id) do nothing;

insert into buildings (id, hospital_id, branch_id, name, floors_count)
values ('33333333-3333-3333-3333-333333333333',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
  'Main Block', 5)
on conflict (id) do nothing;

insert into floors (id, hospital_id, building_id, level, name, layout)
values ('44444444-4444-4444-4444-444444444444',
  '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333',
  0, 'Ground Floor',
  '[{"type":"reception","x":1,"y":1,"label":"Reception A"},
    {"type":"billing","x":2,"y":1,"label":"Billing"},
    {"type":"pharmacy","x":3,"y":1,"label":"Pharmacy"},
    {"type":"lab","x":4,"y":1,"label":"Blood Lab"},
    {"type":"mri","x":5,"y":1,"label":"MRI"},
    {"type":"lift","x":3,"y":2,"label":"Lift A"},
    {"type":"emergency","x":1,"y":2,"label":"Emergency"}]'::jsonb)
on conflict (id) do nothing;

-- Departments
insert into departments (hospital_id, branch_id, name, icon) values
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','Cardiology','heart'),
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','Neurology','brain'),
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','General Medicine','stethoscope'),
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','Orthopedics','bone'),
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','Endocrinology','activity')
on conflict do nothing;

-- A doctor
insert into doctors (hospital_id, branch_id, full_name, specialization,
  qualifications, experience_years, languages, consultation_fee, emergency_available)
values ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',
  'Dr. Ananya Sharma', 'Cardiologist', 'MBBS, MD, DM (Cardiology)', 14,
  array['en','hi','te']::supported_locale[], 800, true)
on conflict do nothing;

-- Lab tests
insert into lab_tests (hospital_id, name, code, sample_type, requires_fasting, price,
  normal_tat_hours, preparation, reference_ranges) values
  ('11111111-1111-1111-1111-111111111111','Complete Blood Count','CBC','blood',false,300,6,
   'No special preparation','{"Hemoglobin":{"min":13,"max":17,"unit":"g/dL"}}'::jsonb),
  ('11111111-1111-1111-1111-111111111111','Lipid Profile','LIPID','blood',true,600,12,
   'Fast for 10-12 hours','{"LDL":{"min":0,"max":100,"unit":"mg/dL"}}'::jsonb),
  ('11111111-1111-1111-1111-111111111111','Vitamin D','VITD','blood',false,1200,24,
   'No special preparation','{"VitaminD":{"min":30,"max":100,"unit":"ng/mL"}}'::jsonb),
  ('11111111-1111-1111-1111-111111111111','HbA1c','HBA1C','blood',false,500,12,
   'No special preparation','{"HbA1c":{"min":4,"max":5.6,"unit":"%"}}'::jsonb)
on conflict do nothing;

-- Nutrient reference rows powering the diet engine.
insert into nutrient_reference (condition, nutrient, guidance, target_value, recommended_foods, avoid_foods) values
  ('diabetes','carbohydrate','Prefer complex carbs with low glycemic index; spread across meals','45-60% of calories, low-GI',
    array['oats','whole wheat roti','brown rice','legumes','vegetables'], array['sugar','white bread','sweets','sugary drinks']),
  ('diabetes','fiber','Increase soluble fiber to slow glucose absorption','25-30 g/day',
    array['oats','beans','apple','flaxseed'], array['refined flour']),
  ('hypertension','sodium','Restrict sodium to lower blood pressure','<1500-2000 mg/day',
    array['fresh vegetables','fruits','low-fat dairy'], array['pickles','papad','processed food','excess salt']),
  ('cholesterol','saturated_fat','Replace saturated with unsaturated fats','<7% of calories',
    array['olive oil','nuts','fish','oats'], array['fried food','red meat','butter','ghee']),
  ('anemia','iron','Increase iron intake with vitamin C for absorption','18 mg/day (women)',
    array['spinach','dates','jaggery','lentils','pomegranate'], array['tea with meals','coffee with meals']),
  ('vit_d_deficiency','vitamin_d','Sun exposure + dietary vitamin D','600-800 IU/day',
    array['fortified milk','egg yolk','mushrooms','fatty fish'], array[]::text[]),
  ('weight_loss','calorie','Moderate calorie deficit with high protein','-500 kcal/day deficit',
    array['vegetables','lean protein','salads'], array['sugary drinks','fried snacks','desserts'])
on conflict do nothing;
-- ============================================================================
-- 19_family_circle.sql
-- Family Circle / Caregiver linking (extends Module 24 Patient + Family).
--
-- Why: a patient who is older (age > 30) or who has children should be able to
-- add and manage family members from one account — book for them, view their
-- reports, hold their emergency info — with explicit, auditable consent.
--
-- Builds on patients.managed_by_user_id (05_patients.sql). This adds the
-- many-to-many "household" model, per-member access scopes, email invitations,
-- and an access audit trail.
-- ============================================================================

-- How much of a dependant's data a caregiver may touch.
do $$ begin
  create type family_access_level as enum (
    'emergency_only',   -- only blood group / allergies / critical info
    'view_only',        -- read profile + reports
    'book_and_view',    -- read + book appointments
    'full_manage'       -- full clinical + billing management
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type invite_status as enum ('pending','accepted','declined','expired','revoked');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- A household / care circle. The "primary" is the account-holder who manages it.
-- ----------------------------------------------------------------------------
create table if not exists family_groups (
  id                 uuid primary key default gen_random_uuid(),
  hospital_id        uuid references hospitals(id) on delete set null,
  primary_user_id    uuid references auth.users(id) on delete set null,
  primary_patient_id uuid references patients(id) on delete set null,
  name               text not null default 'My Family',
  created_at         timestamptz default now(),
  updated_at         timestamptz default now()
);
create index if not exists idx_family_groups_user on family_groups(primary_user_id);
create index if not exists idx_family_groups_hospital on family_groups(hospital_id);

-- ----------------------------------------------------------------------------
-- A person inside a care circle. A member may already be a patient row and/or
-- have their own login; for children/elderly they often have neither yet.
-- ----------------------------------------------------------------------------
create table if not exists family_members (
  id               uuid primary key default gen_random_uuid(),
  family_group_id  uuid not null references family_groups(id) on delete cascade,
  hospital_id      uuid references hospitals(id) on delete set null,
  patient_id       uuid references patients(id) on delete set null,   -- linked clinical record
  member_user_id   uuid references auth.users(id) on delete set null, -- their own account, if any
  full_name        text not null,
  relationship     text not null,            -- spouse, child, father, mother, grandparent...
  gender           gender_type,
  date_of_birth    date,
  is_dependent     boolean default false,    -- child / elderly managed by primary
  is_emergency_contact boolean default false,
  access_level     family_access_level default 'view_only',
  can_book_appointments boolean default false,
  can_view_reports      boolean default true,
  can_view_billing      boolean default false,
  can_view_medications  boolean default true,
  consent_given    boolean default false,    -- adult member must consent to sharing
  consent_given_at timestamptz,
  created_at       timestamptz default now(),
  updated_at       timestamptz default now(),
  unique (family_group_id, patient_id)
);
create index if not exists idx_family_members_group on family_members(family_group_id);
create index if not exists idx_family_members_patient on family_members(patient_id);
create index if not exists idx_family_members_user on family_members(member_user_id);

-- ----------------------------------------------------------------------------
-- Email invitations to join a care circle (Brevo-delivered, no paid SMS).
-- ----------------------------------------------------------------------------
create table if not exists family_invitations (
  id              uuid primary key default gen_random_uuid(),
  family_group_id uuid not null references family_groups(id) on delete cascade,
  hospital_id     uuid references hospitals(id) on delete set null,
  invited_by      uuid references auth.users(id) on delete set null,
  invited_name    text,
  invited_email   text not null,
  invited_phone   text,
  relationship    text,
  access_level    family_access_level default 'view_only',
  token           text unique not null default encode(gen_random_bytes(16), 'hex'),
  status          invite_status default 'pending',
  expires_at      timestamptz default (now() + interval '7 days'),
  accepted_by     uuid references auth.users(id) on delete set null,
  accepted_at     timestamptz,
  created_at      timestamptz default now()
);
create index if not exists idx_family_invites_group on family_invitations(family_group_id);
create index if not exists idx_family_invites_email on family_invitations(invited_email, status);

-- ----------------------------------------------------------------------------
-- Audit trail: every time a caregiver views/acts on a dependant's data.
-- ----------------------------------------------------------------------------
create table if not exists family_access_log (
  id                uuid primary key default gen_random_uuid(),
  family_group_id   uuid references family_groups(id) on delete cascade,
  actor_user_id     uuid references auth.users(id) on delete set null,
  subject_patient_id uuid references patients(id) on delete set null,
  action            text not null,          -- viewed_report, booked_appointment, ...
  resource          text,                   -- table/record reference
  created_at        timestamptz default now()
);
create index if not exists idx_family_access_log_group on family_access_log(family_group_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Helpers
-- ----------------------------------------------------------------------------

-- Age in whole years from a date of birth.
create or replace function public.patient_age(p_dob date)
returns int language sql immutable as $$
  select case when p_dob is null then null
              else extract(year from age(p_dob))::int end;
$$;

-- Is the current user the primary, or an accepted member, of this care circle?
create or replace function public.in_family_group(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from family_groups fg
    where fg.id = p_group and fg.primary_user_id = auth.uid()
  )
  or exists (
    select 1 from family_members fm
    where fm.family_group_id = p_group and fm.member_user_id = auth.uid()
  )
  or public.is_super_admin();
$$;

-- Should the UI prompt this patient to add family members?
-- True when the patient is older than 30, OR already has a child/dependant.
create or replace function public.should_offer_family(p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    public.patient_age((select date_of_birth from patients where id = p_patient)) > 30,
    false)
  or exists (
    select 1
    from family_groups fg
    join family_members fm on fm.family_group_id = fg.id
    where fg.primary_patient_id = p_patient
      and (fm.is_dependent or fm.relationship ilike '%child%')
  );
$$;

-- ----------------------------------------------------------------------------
-- updated_at triggers
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['family_groups','family_members'] loop
    execute format('drop trigger if exists trg_touch_%1$s on %1$s;', t);
    execute format('create trigger trg_touch_%1$s before update on %1$s
                    for each row execute function public.touch_updated_at();', t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table family_groups      enable row level security;
alter table family_members     enable row level security;
alter table family_invitations enable row level security;
alter table family_access_log  enable row level security;

drop policy if exists p_family_groups_access on family_groups;
create policy p_family_groups_access on family_groups for all
  using (primary_user_id = auth.uid() or public.in_family_group(id)
         or public.is_super_admin()
         or (hospital_id is not null and public.is_member_of(hospital_id)))
  with check (primary_user_id = auth.uid() or public.is_super_admin()
         or (hospital_id is not null and public.is_member_of(hospital_id)));

drop policy if exists p_family_members_access on family_members;
create policy p_family_members_access on family_members for all
  using (public.in_family_group(family_group_id)
         or member_user_id = auth.uid()
         or (patient_id is not null and public.owns_patient(patient_id))
         or (hospital_id is not null and public.is_member_of(hospital_id)))
  with check (public.in_family_group(family_group_id)
         or (hospital_id is not null and public.is_member_of(hospital_id)));

drop policy if exists p_family_invites_access on family_invitations;
create policy p_family_invites_access on family_invitations for all
  using (public.in_family_group(family_group_id) or invited_by = auth.uid()
         or public.is_super_admin())
  with check (public.in_family_group(family_group_id) or invited_by = auth.uid()
         or public.is_super_admin());

drop policy if exists p_family_access_log_read on family_access_log;
create policy p_family_access_log_read on family_access_log for select
  using (public.in_family_group(family_group_id) or public.is_super_admin());
drop policy if exists p_family_access_log_insert on family_access_log;
create policy p_family_access_log_insert on family_access_log for insert with check (true);

-- ----------------------------------------------------------------------------
-- Seed: Ravi Kumar (age 60) and his care circle, in the demo hospital.
-- ----------------------------------------------------------------------------
insert into patients (id, hospital_id, mrn, full_name, gender, date_of_birth,
  blood_group, phone, relationship)
values
  ('a1a1a1a1-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'APL-10231', 'Ravi Kumar', 'male', (current_date - interval '60 years')::date,
   'B+', '+91-90000-00001', 'self'),
  ('a1a1a1a1-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'APL-10232', 'Sita Kumar', 'female', (current_date - interval '56 years')::date,
   'O+', '+91-90000-00002', 'spouse'),
  ('a1a1a1a1-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   'APL-10233', 'Arjun Kumar', 'male', (current_date - interval '12 years')::date,
   'B+', null, 'child')
on conflict (id) do update set date_of_birth = excluded.date_of_birth;

insert into family_groups (id, hospital_id, primary_patient_id, name)
values ('b1b1b1b1-0000-0000-0000-000000000001',
  '11111111-1111-1111-1111-111111111111',
  'a1a1a1a1-0000-0000-0000-000000000001', 'Kumar Family')
on conflict (id) do nothing;

insert into family_members (family_group_id, hospital_id, patient_id, full_name,
  relationship, is_dependent, is_emergency_contact, access_level,
  can_book_appointments, can_view_billing, consent_given, consent_given_at)
values
  ('b1b1b1b1-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',
   'a1a1a1a1-0000-0000-0000-000000000002','Sita Kumar','spouse',false,true,
   'full_manage',true,true,true,now()),
  ('b1b1b1b1-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',
   'a1a1a1a1-0000-0000-0000-000000000003','Arjun Kumar','child',true,false,
   'full_manage',true,false,true,now())
on conflict (family_group_id, patient_id) do nothing;
-- ============================================================================
-- 20_navigation_assistant.sql
-- AI Hospital Navigation Assistant (extends Module 12 Indoor Navigation).
--
-- Positions MedFlow AI as a wayfinding companion: a patient/visitor asks in
-- natural language ("where is the MRI?", "take me to Dr. Sharma") in any of the
-- 5 locales, by text or voice; the assistant resolves a destination, computes a
-- route over the nav graph, and gives turn-by-turn, journey-aware directions.
--
-- Enriches nav_nodes / nav_edges, adds amenities (POIs), wayfinding sessions and
-- steps, the AI query log, QR / beacon indoor-positioning, and journey-aware
-- routing that walks a patient through their whole visit.
-- ============================================================================

-- Travel modes the router can plan for (accessibility-aware).
do $$ begin
  create type nav_mode as enum ('walk','wheelchair','lift','stairs','ramp','escalator');
exception when duplicate_object then null; end $$;

do $$ begin
  create type journey_step_status as enum ('pending','current','done','skipped');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Enrich the existing navigation graph (added here as new migration; the base
-- tables live in 13_notifications_navigation.sql — we never reorder).
-- ----------------------------------------------------------------------------
alter table nav_nodes add column if not exists department_id uuid references departments(id) on delete set null;
alter table nav_nodes add column if not exists room_id uuid references rooms(id) on delete set null;
alter table nav_nodes add column if not exists building_id uuid references buildings(id) on delete set null;
alter table nav_nodes add column if not exists icon text;
alter table nav_nodes add column if not exists description text;
alter table nav_nodes add column if not exists search_keywords text[] default '{}';   -- aliases for NL matching
alter table nav_nodes add column if not exists is_accessible boolean default true;     -- step-free reachable
alter table nav_nodes add column if not exists is_active boolean default true;
alter table nav_nodes add column if not exists operating_hours jsonb default '{}'::jsonb;
create index if not exists idx_navnodes_hospital on nav_nodes(hospital_id);
create index if not exists idx_navnodes_keywords on nav_nodes using gin (search_keywords);

alter table nav_edges add column if not exists mode nav_mode default 'walk';
alter table nav_edges add column if not exists est_seconds int;       -- walking time estimate
alter table nav_edges add column if not exists is_bidirectional boolean default true;
create index if not exists idx_navedges_from on nav_edges(from_node);
create index if not exists idx_navedges_to on nav_edges(to_node);

-- ----------------------------------------------------------------------------
-- Amenities / points of interest used by the assistant ("nearest washroom").
-- ----------------------------------------------------------------------------
create table if not exists hospital_amenities (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  floor_id    uuid references floors(id) on delete set null,
  nav_node_id uuid references nav_nodes(id) on delete set null,
  category    text not null,         -- washroom, atm, cafeteria, parking, pharmacy, prayer, waterpoint, wheelchair, exit
  label       text not null,
  description text,
  icon        text,
  is_accessible boolean default true,
  operating_hours jsonb default '{}'::jsonb,
  created_at  timestamptz default now()
);
create index if not exists idx_amenities_hospital on hospital_amenities(hospital_id, category);
create index if not exists idx_amenities_floor on hospital_amenities(floor_id);

-- ----------------------------------------------------------------------------
-- Indoor positioning: QR sticker scans + optional BLE beacons.
-- ----------------------------------------------------------------------------
create table if not exists nav_qr_scans (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid references hospitals(id) on delete set null,
  user_id     uuid references auth.users(id) on delete set null,
  nav_node_id uuid references nav_nodes(id) on delete set null,
  qr_code     text,
  device      text,
  scanned_at  timestamptz default now()
);
create index if not exists idx_navqr_user on nav_qr_scans(user_id, scanned_at desc);

create table if not exists nav_beacons (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  floor_id    uuid references floors(id) on delete set null,
  nav_node_id uuid references nav_nodes(id) on delete set null,
  uuid_value  text,                  -- BLE beacon UUID / major / minor
  major       int,
  minor       int,
  label       text,
  created_at  timestamptz default now()
);
create index if not exists idx_navbeacons_hospital on nav_beacons(hospital_id);

-- ----------------------------------------------------------------------------
-- A wayfinding session: one "take me there" interaction, possibly voice.
-- ----------------------------------------------------------------------------
create table if not exists navigation_sessions (
  id               uuid primary key default gen_random_uuid(),
  hospital_id      uuid references hospitals(id) on delete set null,
  user_id          uuid references auth.users(id) on delete set null,
  patient_id       uuid references patients(id) on delete set null,
  origin_node_id   uuid references nav_nodes(id) on delete set null,
  destination_node_id uuid references nav_nodes(id) on delete set null,
  destination_label text,
  locale           supported_locale default 'en',
  input_mode       text default 'text',   -- text, voice
  accessibility_mode boolean default false, -- prefer lifts/ramps, avoid stairs
  status           text default 'active',  -- active, arrived, abandoned
  total_distance   double precision,
  eta_seconds      int,
  started_at       timestamptz default now(),
  ended_at         timestamptz
);
create index if not exists idx_navsessions_user on navigation_sessions(user_id, started_at desc);
create index if not exists idx_navsessions_hospital on navigation_sessions(hospital_id);

-- Turn-by-turn steps for a session (localized instruction text persisted).
create table if not exists navigation_steps (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references navigation_sessions(id) on delete cascade,
  seq         int not null,
  nav_node_id uuid references nav_nodes(id) on delete set null,
  instruction text not null,          -- "Turn left at Reception A, take Lift A to floor 3"
  mode        nav_mode default 'walk',
  distance    double precision,
  icon        text,
  created_at  timestamptz default now(),
  unique (session_id, seq)
);
create index if not exists idx_navsteps_session on navigation_steps(session_id, seq);

-- ----------------------------------------------------------------------------
-- AI assistant query log: the raw natural-language ask + resolved intent.
-- This is the navigation analogue of ai_chat_messages and feeds analytics.
-- ----------------------------------------------------------------------------
create table if not exists nav_assistant_queries (
  id              uuid primary key default gen_random_uuid(),
  hospital_id     uuid references hospitals(id) on delete set null,
  user_id         uuid references auth.users(id) on delete set null,
  session_id      uuid references navigation_sessions(id) on delete set null,
  locale          supported_locale default 'en',
  input_mode      text default 'text',    -- text, voice
  query_text      text not null,
  intent          text,                   -- find_place, find_doctor, find_department, amenity, journey_next
  resolved_node_id uuid references nav_nodes(id) on delete set null,
  confidence      numeric(4,3),
  response_text   text,
  was_helpful     boolean,                -- thumbs up/down feedback
  created_at      timestamptz default now()
);
create index if not exists idx_navqueries_hospital on nav_assistant_queries(hospital_id, created_at desc);
create index if not exists idx_navqueries_user on nav_assistant_queries(user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Journey-aware navigation: walk a patient through their whole visit
-- (reception -> vitals -> doctor -> lab -> pharmacy -> billing -> exit),
-- routing them to the next stop and adapting to live queue waits.
-- ----------------------------------------------------------------------------
create table if not exists journey_templates (
  id          uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references hospitals(id) on delete cascade,
  name        text not null,           -- "OPD Consultation", "Lab Visit", "Day Surgery"
  description text,
  is_active   boolean default true,
  created_at  timestamptz default now()
);
create index if not exists idx_journeytmpl_hospital on journey_templates(hospital_id);

create table if not exists journey_template_steps (
  id           uuid primary key default gen_random_uuid(),
  template_id  uuid not null references journey_templates(id) on delete cascade,
  seq          int not null,
  label        text not null,          -- "Check in at Reception"
  node_kind    text,                   -- reception, vitals, consult, lab, pharmacy, billing, exit
  department_id uuid references departments(id) on delete set null,
  is_optional  boolean default false,
  unique (template_id, seq)
);

create table if not exists patient_journeys (
  id             uuid primary key default gen_random_uuid(),
  hospital_id    uuid not null references hospitals(id) on delete cascade,
  patient_id     uuid not null references patients(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  template_id    uuid references journey_templates(id) on delete set null,
  status         text default 'active',  -- active, completed, abandoned
  started_at     timestamptz default now(),
  completed_at   timestamptz
);
create index if not exists idx_patjourney_patient on patient_journeys(patient_id, started_at desc);
create index if not exists idx_patjourney_hospital on patient_journeys(hospital_id);

create table if not exists journey_stops (
  id           uuid primary key default gen_random_uuid(),
  journey_id   uuid not null references patient_journeys(id) on delete cascade,
  seq          int not null,
  label        text not null,
  nav_node_id  uuid references nav_nodes(id) on delete set null,
  department_id uuid references departments(id) on delete set null,
  status       journey_step_status default 'pending',
  eta_seconds  int,
  queue_wait_min int,                    -- pulled from live queue at this stop
  arrived_at   timestamptz,
  completed_at timestamptz,
  unique (journey_id, seq)
);
create index if not exists idx_journeystops_journey on journey_stops(journey_id, seq);

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table hospital_amenities     enable row level security;
alter table nav_qr_scans           enable row level security;
alter table nav_beacons            enable row level security;
alter table navigation_sessions    enable row level security;
alter table navigation_steps       enable row level security;
alter table nav_assistant_queries  enable row level security;
alter table journey_templates      enable row level security;
alter table journey_template_steps enable row level security;
alter table patient_journeys       enable row level security;
alter table journey_stops          enable row level security;

-- Hospital-scoped reference data: public read, staff write.
do $$
declare t text;
begin
  foreach t in array array['hospital_amenities','nav_beacons','journey_templates'] loop
    execute format($f$
      drop policy if exists p_%1$s_read on %1$s;
      create policy p_%1$s_read on %1$s for select using (true);
      drop policy if exists p_%1$s_write on %1$s;
      create policy p_%1$s_write on %1$s for all
        using (public.is_member_of(hospital_id) and public.has_role(hospital_id,
               array['hospital_admin','receptionist']::app_role[]))
        with check (public.is_member_of(hospital_id));
    $f$, t);
  end loop;
end $$;

-- journey_template_steps: read public, write via parent template's hospital.
drop policy if exists p_journeytmplsteps_read on journey_template_steps;
create policy p_journeytmplsteps_read on journey_template_steps for select using (true);
drop policy if exists p_journeytmplsteps_write on journey_template_steps;
create policy p_journeytmplsteps_write on journey_template_steps for all
  using (exists (select 1 from journey_templates jt
                 where jt.id = template_id and public.is_member_of(jt.hospital_id)))
  with check (exists (select 1 from journey_templates jt
                 where jt.id = template_id and public.is_member_of(jt.hospital_id)));

-- QR scans + assistant queries + sessions: owned by the user (or hospital staff).
drop policy if exists p_navqr_access on nav_qr_scans;
create policy p_navqr_access on nav_qr_scans for all
  using (user_id = auth.uid() or public.is_super_admin()
         or (hospital_id is not null and public.is_member_of(hospital_id)))
  with check (user_id = auth.uid() or (hospital_id is not null and public.is_member_of(hospital_id)));

drop policy if exists p_navsessions_access on navigation_sessions;
create policy p_navsessions_access on navigation_sessions for all
  using (user_id = auth.uid() or public.is_super_admin()
         or (patient_id is not null and public.owns_patient(patient_id))
         or (hospital_id is not null and public.is_member_of(hospital_id)))
  with check (user_id = auth.uid()
         or (hospital_id is not null and public.is_member_of(hospital_id)));

drop policy if exists p_navsteps_access on navigation_steps;
create policy p_navsteps_access on navigation_steps for all
  using (exists (select 1 from navigation_sessions s where s.id = session_id
                 and (s.user_id = auth.uid() or public.is_super_admin()
                      or (s.hospital_id is not null and public.is_member_of(s.hospital_id)))))
  with check (exists (select 1 from navigation_sessions s where s.id = session_id
                 and (s.user_id = auth.uid()
                      or (s.hospital_id is not null and public.is_member_of(s.hospital_id)))));

drop policy if exists p_navqueries_access on nav_assistant_queries;
create policy p_navqueries_access on nav_assistant_queries for all
  using (user_id = auth.uid() or public.is_super_admin()
         or (hospital_id is not null and public.is_member_of(hospital_id)))
  with check (user_id = auth.uid() or user_id is null
         or (hospital_id is not null and public.is_member_of(hospital_id)));

-- Patient journeys + stops: patient-owned (owns_patient).
drop policy if exists p_patjourney_access on patient_journeys;
create policy p_patjourney_access on patient_journeys for all
  using (public.owns_patient(patient_id))
  with check (public.owns_patient(patient_id));

drop policy if exists p_journeystops_access on journey_stops;
create policy p_journeystops_access on journey_stops for all
  using (exists (select 1 from patient_journeys j where j.id = journey_id and public.owns_patient(j.patient_id)))
  with check (exists (select 1 from patient_journeys j where j.id = journey_id and public.owns_patient(j.patient_id)));

-- ----------------------------------------------------------------------------
-- Seed: navigation nodes for the demo ground floor + an OPD journey template.
-- ----------------------------------------------------------------------------
insert into nav_nodes (id, hospital_id, floor_id, label, kind, x, y, qr_code,
  icon, description, search_keywords, is_accessible)
values
  ('c1c1c1c1-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444','Reception A','reception',1,1,'QR-GF-RECEP',
   'concierge','Main check-in desk', array['reception','check in','front desk','help'], true),
  ('c1c1c1c1-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444','Billing','billing',2,1,'QR-GF-BILL',
   'receipt','Billing & payments', array['billing','payment','cash','counter'], true),
  ('c1c1c1c1-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444','Pharmacy','pharmacy',3,1,'QR-GF-PHARM',
   'pill','Hospital pharmacy', array['pharmacy','medicine','medical store','chemist'], true),
  ('c1c1c1c1-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444','Blood Lab','lab',4,1,'QR-GF-LAB',
   'flask','Blood sample collection', array['lab','blood test','sample','pathology'], true),
  ('c1c1c1c1-0000-0000-0000-000000000005','11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444','MRI','mri',5,1,'QR-GF-MRI',
   'scan','MRI imaging suite', array['mri','scan','radiology','imaging'], true),
  ('c1c1c1c1-0000-0000-0000-000000000006','11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444','Lift A','lift',3,2,'QR-GF-LIFT',
   'elevator','Elevator to all floors', array['lift','elevator','up','down'], true),
  ('c1c1c1c1-0000-0000-0000-000000000007','11111111-1111-1111-1111-111111111111',
   '44444444-4444-4444-4444-444444444444','Emergency','emergency',1,2,'QR-GF-ER',
   'siren','Emergency / Casualty', array['emergency','casualty','er','ambulance'], true)
on conflict (id) do nothing;

insert into nav_edges (hospital_id, from_node, to_node, distance, mode, est_seconds)
values
  ('11111111-1111-1111-1111-111111111111','c1c1c1c1-0000-0000-0000-000000000001','c1c1c1c1-0000-0000-0000-000000000002',5,'walk',40),
  ('11111111-1111-1111-1111-111111111111','c1c1c1c1-0000-0000-0000-000000000002','c1c1c1c1-0000-0000-0000-000000000003',5,'walk',40),
  ('11111111-1111-1111-1111-111111111111','c1c1c1c1-0000-0000-0000-000000000003','c1c1c1c1-0000-0000-0000-000000000004',5,'walk',40),
  ('11111111-1111-1111-1111-111111111111','c1c1c1c1-0000-0000-0000-000000000004','c1c1c1c1-0000-0000-0000-000000000005',5,'walk',40),
  ('11111111-1111-1111-1111-111111111111','c1c1c1c1-0000-0000-0000-000000000001','c1c1c1c1-0000-0000-0000-000000000006',6,'walk',50),
  ('11111111-1111-1111-1111-111111111111','c1c1c1c1-0000-0000-0000-000000000001','c1c1c1c1-0000-0000-0000-000000000007',6,'walk',50)
on conflict do nothing;

insert into hospital_amenities (hospital_id, floor_id, nav_node_id, category, label, icon)
values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444444',
   'c1c1c1c1-0000-0000-0000-000000000006','washroom','Ground Floor Washroom','toilet'),
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444444',
   'c1c1c1c1-0000-0000-0000-000000000002','atm','ATM near Billing','banknote'),
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444444',
   'c1c1c1c1-0000-0000-0000-000000000001','cafeteria','Cafeteria','coffee')
on conflict do nothing;

insert into journey_templates (id, hospital_id, name, description)
values ('d1d1d1d1-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',
  'OPD Consultation','Standard outpatient visit flow')
on conflict (id) do nothing;

insert into journey_template_steps (template_id, seq, label, node_kind)
values
  ('d1d1d1d1-0000-0000-0000-000000000001',1,'Check in at Reception','reception'),
  ('d1d1d1d1-0000-0000-0000-000000000001',2,'Record vitals','vitals'),
  ('d1d1d1d1-0000-0000-0000-000000000001',3,'Consult the doctor','consult'),
  ('d1d1d1d1-0000-0000-0000-000000000001',4,'Lab tests (if advised)','lab'),
  ('d1d1d1d1-0000-0000-0000-000000000001',5,'Collect medicines','pharmacy'),
  ('d1d1d1d1-0000-0000-0000-000000000001',6,'Settle billing','billing'),
  ('d1d1d1d1-0000-0000-0000-000000000001',7,'Exit','exit')
on conflict (template_id, seq) do nothing;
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
