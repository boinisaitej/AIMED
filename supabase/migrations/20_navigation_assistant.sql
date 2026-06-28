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
