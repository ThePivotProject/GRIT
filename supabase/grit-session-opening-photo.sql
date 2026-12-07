begin;

alter table public.grit_session_reflections
  add column if not exists looking_forward text,
  add column if not exists safe_status text,
  add column if not exists supported_status text,
  add column if not exists believed_status text,
  add column if not exists loved_status text,
  add column if not exists homework_photo_path text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_looking_forward_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_looking_forward_check
      check (looking_forward is null or char_length(looking_forward) <= 500);
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_safe_status_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_safe_status_check
      check (safe_status is null or safe_status in ('yes','not_sure','need_support'));
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_supported_status_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_supported_status_check
      check (supported_status is null or supported_status in ('yes','not_sure','need_support'));
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_believed_status_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_believed_status_check
      check (believed_status is null or believed_status in ('yes','not_sure','need_support'));
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_loved_status_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_loved_status_check
      check (loved_status is null or loved_status in ('yes','not_sure','need_support'));
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_homework_photo_path_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_homework_photo_path_check
      check (homework_photo_path is null or homework_photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$');
  end if;
end $$;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('grit-session-photos','grit-session-photos',false,5242880,array['image/jpeg'])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg'];

drop policy if exists grit_session_photo_coach_insert on storage.objects;
create policy grit_session_photo_coach_insert on storage.objects for insert to authenticated
  with check (
    bucket_id='grit-session-photos'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$'
    and (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id::text=(storage.foldername(name))[1] and athlete.coach_id=(select auth.uid()))
  );

drop policy if exists grit_session_photo_coach_update on storage.objects;
create policy grit_session_photo_coach_update on storage.objects for update to authenticated
  using (
    bucket_id='grit-session-photos'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$'
    and (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id::text=(storage.foldername(name))[1] and athlete.coach_id=(select auth.uid()))
  )
  with check (
    bucket_id='grit-session-photos'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$'
    and (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id::text=(storage.foldername(name))[1] and athlete.coach_id=(select auth.uid()))
  );

drop policy if exists grit_session_photo_coach_read on storage.objects;
create policy grit_session_photo_coach_read on storage.objects for select to authenticated
  using (
    bucket_id='grit-session-photos'
    and (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id::text=(storage.foldername(name))[1] and athlete.coach_id=(select auth.uid()))
  );

drop policy if exists grit_session_photo_linked_read on storage.objects;
create policy grit_session_photo_linked_read on storage.objects for select to authenticated
  using (
    bucket_id='grit-session-photos'
    and exists (select 1 from public.grit_access link
      where link.athlete_id::text=(storage.foldername(name))[1]
        and link.user_id=(select auth.uid()) and link.role in ('athlete','family'))
  );

comment on column public.grit_session_reflections.looking_forward is 'Athlete session opening check-in: what they are looking forward to.';
comment on column public.grit_session_reflections.safe_status is 'Private opening check-in response; follow up when not yes.';
comment on column public.grit_session_reflections.homework_photo_path is 'Path to a private, athlete-approved session homework celebration photo.';

commit;
