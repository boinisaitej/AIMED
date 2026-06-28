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
