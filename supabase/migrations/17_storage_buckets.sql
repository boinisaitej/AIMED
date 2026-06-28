-- ============================================================================
-- 17_storage_buckets.sql
-- Supabase Storage buckets for medical files + RLS on storage.objects.
-- (Module 36: Encrypted Files / Secure Report Sharing)
-- ============================================================================

insert into storage.buckets (id, name, public)
values
  ('medical-documents', 'medical-documents', false),
  ('radiology-images',  'radiology-images',  false),
  ('hospital-assets',   'hospital-assets',   true),   -- logos, banners
  ('kb-documents',      'kb-documents',       false), -- RAG source files
  ('voice-audio',       'voice-audio',        false)  -- TTS output cache
on conflict (id) do nothing;

-- Private medical files: a user may access objects under a folder named with
-- their own auth uid  (path convention: <auth_uid>/<patient_id>/<file>).
drop policy if exists p_storage_med_read on storage.objects;
create policy p_storage_med_read on storage.objects for select
  using (
    bucket_id in ('medical-documents','radiology-images','voice-audio')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists p_storage_med_write on storage.objects;
create policy p_storage_med_write on storage.objects for insert
  with check (
    bucket_id in ('medical-documents','radiology-images','voice-audio')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists p_storage_med_delete on storage.objects;
create policy p_storage_med_delete on storage.objects for delete
  using (
    bucket_id in ('medical-documents','radiology-images','voice-audio')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Public hospital assets: anyone can read.
drop policy if exists p_storage_assets_read on storage.objects;
create policy p_storage_assets_read on storage.objects for select
  using (bucket_id = 'hospital-assets');
