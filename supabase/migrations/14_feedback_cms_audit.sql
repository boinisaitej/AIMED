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
