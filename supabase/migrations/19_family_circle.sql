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
