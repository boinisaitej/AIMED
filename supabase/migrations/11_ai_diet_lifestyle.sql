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
