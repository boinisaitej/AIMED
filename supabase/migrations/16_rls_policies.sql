-- ============================================================================
-- 16_rls_policies.sql  (Module 36: Row Level Security, multi-tenant isolation)
-- Run AFTER all tables exist. Enables RLS and defines access policies.
--
-- Model:
--   * Patients (and family managers) can read/write THEIR OWN clinical data.
--   * Hospital staff can access data belonging to THEIR hospital.
--   * Super admin can access everything.
-- ============================================================================

-- Does the current user own / manage this patient row?
create or replace function public.owns_patient(p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from patients p
    where p.id = p_patient
      and (p.user_id = auth.uid() or p.managed_by_user_id = auth.uid())
  )
  or public.is_super_admin()
  or exists (  -- staff in the same hospital as the patient
    select 1 from patients p
    join user_roles ur on ur.hospital_id = p.hospital_id
    where p.id = p_patient and ur.user_id = auth.uid() and ur.is_active
      and ur.role <> 'patient'
  );
$$;

-- Helper to enable RLS + a permissive base for a set of tables.
do $$
declare t text;
begin
  foreach t in array array[
    'hospitals','branches','buildings','floors','rooms',
    'profiles','user_roles','departments','doctors','doctor_leaves',
    'reception_counters','reception_staff',
    'patients','medical_history','family_history','allergies',
    'patient_insurance','emergency_contacts','vitals',
    'appointments','queue_tokens',
    'labs','lab_tests','lab_orders','lab_results','radiology_studies',
    'medicines','prescriptions','prescription_items','medication_reminders',
    'documents','report_analyses','timeline_events',
    'bills','bill_items','payments','insurance_claims',
    'ai_chat_sessions','ai_chat_messages','symptom_analyses','diet_plans',
    'nutrient_reference','risk_assessments','visit_preparations',
    'kb_documents','kb_chunks','notifications','nav_nodes','nav_edges',
    'emergency_events','feedback','cms_content','analytics_snapshots','audit_logs'
  ] loop
    execute format('alter table %I enable row level security;', t);
  end loop;
end $$;

-- ---- profiles: self only ---------------------------------------------------
drop policy if exists p_profiles_self on profiles;
create policy p_profiles_self on profiles
  for all using (id = auth.uid() or public.is_super_admin())
  with check (id = auth.uid() or public.is_super_admin());

-- ---- user_roles: read own; super admin manages ----------------------------
drop policy if exists p_userroles_read on user_roles;
create policy p_userroles_read on user_roles
  for select using (user_id = auth.uid() or public.is_super_admin()
    or public.has_role(hospital_id, array['hospital_admin']::app_role[]));
drop policy if exists p_userroles_admin on user_roles;
create policy p_userroles_admin on user_roles
  for all using (public.is_super_admin()
    or public.has_role(hospital_id, array['hospital_admin']::app_role[]))
  with check (public.is_super_admin()
    or public.has_role(hospital_id, array['hospital_admin']::app_role[]));

-- ---- hospitals: members read; super admin writes; published is public read -
drop policy if exists p_hospitals_read on hospitals;
create policy p_hospitals_read on hospitals
  for select using (true);  -- public directory of hospitals
drop policy if exists p_hospitals_write on hospitals;
create policy p_hospitals_write on hospitals
  for all using (public.is_super_admin()
    or public.has_role(id, array['hospital_admin']::app_role[]))
  with check (public.is_super_admin()
    or public.has_role(id, array['hospital_admin']::app_role[]));

-- ---- Hospital-scoped structural tables: members of hospital_id -------------
do $$
declare t text;
begin
  foreach t in array array[
    'branches','buildings','floors','rooms','departments','doctors',
    'reception_counters','labs','lab_tests','medicines','nav_nodes','nav_edges',
    'cms_content','kb_documents','kb_chunks','analytics_snapshots'
  ] loop
    execute format($f$
      drop policy if exists p_%1$s_read on %1$s;
      create policy p_%1$s_read on %1$s for select
        using (true);
      drop policy if exists p_%1$s_write on %1$s;
      create policy p_%1$s_write on %1$s for all
        using (public.is_member_of(hospital_id) and public.has_role(hospital_id,
               array['hospital_admin','receptionist','doctor','lab_technician','radiologist','pharmacist']::app_role[]))
        with check (public.is_member_of(hospital_id));
    $f$, t);
  end loop;
end $$;

-- ---- doctor_leaves: staff in same hospital as doctor ----------------------
drop policy if exists p_doctorleaves_access on doctor_leaves;
create policy p_doctorleaves_access on doctor_leaves for all
  using (public.is_super_admin()
    or (public.is_member_of((select hospital_id from doctors where id = doctor_id))))
  with check (public.is_super_admin()
    or (public.is_member_of((select hospital_id from doctors where id = doctor_id))));

-- ---- prescription_items: access via prescription.patient_id ----------------
drop policy if exists p_prescriptionitems_access on prescription_items;
create policy p_prescriptionitems_access on prescription_items for all
  using (public.owns_patient((select patient_id from prescriptions where id = prescription_id)))
  with check (public.owns_patient((select patient_id from prescriptions where id = prescription_id)));

-- ---- Patient-owned clinical tables (owns_patient) --------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'patients','medical_history','family_history','allergies','patient_insurance',
    'emergency_contacts','vitals','appointments','lab_orders','lab_results',
    'radiology_studies','prescriptions','medication_reminders',
    'documents','report_analyses','timeline_events','bills','bill_items',
    'insurance_claims','symptom_analyses','diet_plans','risk_assessments',
    'visit_preparations','feedback'
  ] loop
    if t = 'patients' then
      execute $f$
        drop policy if exists p_patients_access on patients;
        create policy p_patients_access on patients for all
          using (user_id = auth.uid() or managed_by_user_id = auth.uid()
                 or public.is_super_admin()
                 or (hospital_id is not null and public.is_member_of(hospital_id)))
          with check (user_id = auth.uid() or managed_by_user_id = auth.uid()
                 or public.is_super_admin()
                 or (hospital_id is not null and public.is_member_of(hospital_id)));
      $f$;
    else
      execute format($f$
        drop policy if exists p_%1$s_access on %1$s;
        create policy p_%1$s_access on %1$s for all
          using (public.owns_patient(patient_id))
          with check (public.owns_patient(patient_id));
      $f$, t);
    end if;
  end loop;
end $$;

-- ---- queue_tokens, bill_items, payments (joined ownership) -----------------
drop policy if exists p_queue_access on queue_tokens;
create policy p_queue_access on queue_tokens for all
  using (public.is_member_of(hospital_id) or public.owns_patient(patient_id))
  with check (public.is_member_of(hospital_id) or public.owns_patient(patient_id));

drop policy if exists p_billitems_access on bill_items;
create policy p_billitems_access on bill_items for all
  using (exists (select 1 from bills b where b.id = bill_id and public.owns_patient(b.patient_id)))
  with check (exists (select 1 from bills b where b.id = bill_id and public.owns_patient(b.patient_id)));

drop policy if exists p_payments_access on payments;
create policy p_payments_access on payments for all
  using (exists (select 1 from bills b where b.id = bill_id and public.owns_patient(b.patient_id)))
  with check (exists (select 1 from bills b where b.id = bill_id and public.owns_patient(b.patient_id)));

-- ---- AI chat (owner = user_id) --------------------------------------------
drop policy if exists p_chatsessions_access on ai_chat_sessions;
create policy p_chatsessions_access on ai_chat_sessions for all
  using (user_id = auth.uid() or public.is_super_admin())
  with check (user_id = auth.uid());
drop policy if exists p_chatmsgs_access on ai_chat_messages;
create policy p_chatmsgs_access on ai_chat_messages for all
  using (exists (select 1 from ai_chat_sessions s where s.id = session_id and s.user_id = auth.uid()))
  with check (exists (select 1 from ai_chat_sessions s where s.id = session_id and s.user_id = auth.uid()));

-- ---- notifications (own) ---------------------------------------------------
drop policy if exists p_notifications_access on notifications;
create policy p_notifications_access on notifications for all
  using (user_id = auth.uid() or public.is_super_admin())
  with check (user_id = auth.uid() or public.is_super_admin());

-- ---- reception_staff, emergency_events, audit_logs ------------------------
drop policy if exists p_recstaff_access on reception_staff;
create policy p_recstaff_access on reception_staff for select using (true);

drop policy if exists p_emergency_access on emergency_events;
create policy p_emergency_access on emergency_events for all
  using (triggered_by = auth.uid() or public.is_super_admin()
         or (hospital_id is not null and public.is_member_of(hospital_id)))
  with check (true);

drop policy if exists p_audit_read on audit_logs;
create policy p_audit_read on audit_logs for select
  using (public.is_super_admin() or public.has_role(hospital_id, array['hospital_admin']::app_role[]));
drop policy if exists p_audit_insert on audit_logs;
create policy p_audit_insert on audit_logs for insert with check (true);

-- ---- nutrient_reference: public read --------------------------------------
drop policy if exists p_nutrient_read on nutrient_reference;
create policy p_nutrient_read on nutrient_reference for select using (true);
