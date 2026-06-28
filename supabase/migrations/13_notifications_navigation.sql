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
