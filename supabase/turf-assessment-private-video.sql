-- Deployed phase one: private clips use athlete-id/assessment-id/random-file paths.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('grit-turf-assessment-video','grit-turf-assessment-video',false,52428800,array['video/mp4','video/webm'])
on conflict(id) do nothing;
create policy turf_video_coach_read on storage.objects for select to authenticated using (
 bucket_id='grit-turf-assessment-video' and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.turf_assessments t join public.grit_athletes a on a.id=t.athlete_id
 where t.athlete_id::text=split_part(name,'/',1) and t.id::text=split_part(name,'/',2)
 and t.coach_id=(select auth.uid()) and a.coach_id=(select auth.uid()))
);
create policy turf_video_coach_insert on storage.objects for insert to authenticated with check (
 bucket_id='grit-turf-assessment-video' and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.turf_assessments t join public.grit_athletes a on a.id=t.athlete_id
 where t.athlete_id::text=split_part(name,'/',1) and t.id::text=split_part(name,'/',2)
 and t.status='draft' and t.coach_id=(select auth.uid()) and a.coach_id=(select auth.uid()))
);
create policy turf_video_coach_delete on storage.objects for delete to authenticated using (
 bucket_id='grit-turf-assessment-video' and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.turf_assessments t join public.grit_athletes a on a.id=t.athlete_id
 where t.athlete_id::text=split_part(name,'/',1) and t.id::text=split_part(name,'/',2)
 and t.status='draft' and t.coach_id=(select auth.uid()) and a.coach_id=(select auth.uid()))
);
commit;
