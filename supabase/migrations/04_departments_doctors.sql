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
