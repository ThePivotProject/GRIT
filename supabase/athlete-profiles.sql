begin;
alter table public.grit_athletes
  add column if not exists position text,
  add column if not exists grit_motto text,
  add column if not exists strengths text,
  add column if not exists development_focus text,
  add column if not exists photo_path text,
  add column if not exists homework text;

alter table public.grit_athletes drop constraint if exists grit_athletes_homework_length;
alter table public.grit_athletes add constraint grit_athletes_homework_length
  check (homework is null or char_length(homework) <= 1000);
commit;

begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('grit-athlete-photos','grit-athlete-photos',false,5242880,array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public=false,file_size_limit=5242880,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','image/heic'];

create policy grit_photo_coach_read on storage.objects for select to authenticated
using (bucket_id='grit-athlete-photos' and exists (
 select 1 from public.grit_athletes a where a.id::text=name and a.coach_id=(select auth.uid())
 and (select auth.jwt()->'app_metadata'->>'role')='coach'));

create policy grit_photo_family_read on storage.objects for select to authenticated
using (bucket_id='grit-athlete-photos' and exists (
 select 1 from public.grit_access l where l.athlete_id::text=name and l.user_id=(select auth.uid())));

create policy grit_photo_coach_insert on storage.objects for insert to authenticated
with check (bucket_id='grit-athlete-photos' and exists (
 select 1 from public.grit_athletes a where a.id::text=name and a.coach_id=(select auth.uid())
 and (select auth.jwt()->'app_metadata'->>'role')='coach'));

create policy grit_photo_coach_update on storage.objects for update to authenticated
using (bucket_id='grit-athlete-photos' and exists (
 select 1 from public.grit_athletes a where a.id::text=name and a.coach_id=(select auth.uid())
 and (select auth.jwt()->'app_metadata'->>'role')='coach'))
with check (bucket_id='grit-athlete-photos' and exists (
 select 1 from public.grit_athletes a where a.id::text=name and a.coach_id=(select auth.uid())
 and (select auth.jwt()->'app_metadata'->>'role')='coach'));
commit;
