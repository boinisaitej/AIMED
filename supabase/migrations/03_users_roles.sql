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
