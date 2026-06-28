-- ============================================================================
-- 01_enums.sql
-- Shared enumerated types used across the platform.
-- ============================================================================

do $$ begin
  -- App roles (Module: Roles)
  create type app_role as enum (
    'super_admin', 'hospital_admin', 'receptionist', 'doctor', 'nurse',
    'lab_technician', 'radiologist', 'pharmacist', 'billing_executive',
    'insurance_executive', 'patient', 'family_member', 'guest_visitor'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type gender_type as enum ('male', 'female', 'other', 'prefer_not_to_say');
exception when duplicate_object then null; end $$;

do $$ begin
  create type blood_group as enum ('A+','A-','B+','B-','AB+','AB-','O+','O-','unknown');
exception when duplicate_object then null; end $$;

do $$ begin
  create type appointment_status as enum (
    'requested','confirmed','checked_in','in_progress','completed',
    'cancelled','no_show','rescheduled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type appointment_type as enum (
    'online','walk_in','emergency','video_consultation','follow_up'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type queue_status as enum ('waiting','called','serving','done','skipped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type report_status as enum ('ordered','sample_collected','processing','testing','completed','ready','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type document_type as enum (
    'blood_report','ecg','mri','ct_scan','xray','prescription','lab_report',
    'discharge_summary','insurance','bill','invoice','certificate','consent_form','other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type bill_status as enum ('draft','pending','partially_paid','paid','refunded','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type insurance_status as enum ('not_applicable','pending','approved','rejected','partially_approved','cashless_active');
exception when duplicate_object then null; end $$;

do $$ begin
  create type urgency_level as enum ('routine','soon','urgent','emergency');
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_type as enum (
    'appointment','doctor_delay','medicine_reminder','follow_up','report_ready',
    'payment_due','emergency','general'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  -- Supported languages for multilingual + voice (Module 26)
  create type supported_locale as enum ('en','te','hi','ta','kn');
exception when duplicate_object then null; end $$;
