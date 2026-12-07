-- Let an authenticated athlete replace only the profile image belonging to
-- their athlete link. The bucket remains private; family access stays read-only.
begin;

drop policy if exists grit_photo_athlete_insert on storage.objects;
create policy grit_photo_athlete_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'grit-athlete-photos'
  and exists (
    select 1 from public.grit_access link
    where link.athlete_id::text = name
      and link.user_id = (select auth.uid())
      and link.role = 'athlete'
      and (select auth.jwt()->'app_metadata'->>'role') = 'athlete'
  )
);

drop policy if exists grit_photo_athlete_update on storage.objects;
create policy grit_photo_athlete_update on storage.objects for update to authenticated
using (
  bucket_id = 'grit-athlete-photos'
  and exists (
    select 1 from public.grit_access link
    where link.athlete_id::text = name
      and link.user_id = (select auth.uid())
      and link.role = 'athlete'
      and (select auth.jwt()->'app_metadata'->>'role') = 'athlete'
  )
)
with check (
  bucket_id = 'grit-athlete-photos'
  and exists (
    select 1 from public.grit_access link
    where link.athlete_id::text = name
      and link.user_id = (select auth.uid())
      and link.role = 'athlete'
      and (select auth.jwt()->'app_metadata'->>'role') = 'athlete'
  )
);

create or replace function public.grit_set_athlete_photo(target_athlete_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.jwt()->'app_metadata'->>'role') is distinct from 'athlete'
    or not exists (
      select 1 from public.grit_access link
      where link.athlete_id = target_athlete_id
        and link.user_id = (select auth.uid())
        and link.role = 'athlete'
    ) then
    raise exception 'Athlete profile access required';
  end if;

  update public.grit_athletes
  set photo_path = target_athlete_id::text
  where id = target_athlete_id;
end;
$$;

revoke all on function public.grit_set_athlete_photo(uuid) from public, anon, authenticated;
grant execute on function public.grit_set_athlete_photo(uuid) to authenticated;

commit;
