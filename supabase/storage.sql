-- =========================================================
-- Sprachweg Lernen – الملفات (Supabase Storage)
--   medien   : صوت وصور الدروس. المسار: <الواجب>/audio/<ملف>.mp3 و <الواجب>/bilder/<ملف>.png
--              يقرؤها من سجّل الدخول فقط.
--   sprechen : تسجيلات الطلبة (Teil 6). كل طالب يرفع في مجلده، والأستاذ يستمع للجميع.
-- =========================================================

insert into storage.buckets (id, name, public)
values ('medien', 'medien', false), ('sprechen', 'sprechen', false)
on conflict (id) do nothing;

drop policy if exists "medien: signed-in can read" on storage.objects;
create policy "medien: signed-in can read" on storage.objects for select to authenticated
  using (bucket_id = 'medien');

drop policy if exists "sprechen: upload own folder" on storage.objects;
create policy "sprechen: upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'sprechen' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "sprechen: read own or teacher" on storage.objects;
create policy "sprechen: read own or teacher" on storage.objects for select to authenticated
  using (bucket_id = 'sprechen'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_teacher()));
