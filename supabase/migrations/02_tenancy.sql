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
