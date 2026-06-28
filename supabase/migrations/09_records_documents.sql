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
