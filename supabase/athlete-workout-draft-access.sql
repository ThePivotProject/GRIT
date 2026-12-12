-- Athlete drafts stay separate from coach-assigned training.
-- Deployed as Supabase migration restore_athlete_workout_draft_access.
begin;
grant select, insert on public.grit_athlete_workout_drafts to authenticated;
create policy grit_athlete_draft_read_own on public.grit_athlete_workout_drafts
  for select to authenticated using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'athlete'
    and exists (select 1 from public.grit_access link
      where link.athlete_id = grit_athlete_workout_drafts.athlete_id
        and link.user_id = (select auth.uid()) and link.role = 'athlete')
  );
create policy grit_athlete_draft_insert_own on public.grit_athlete_workout_drafts
  for insert to authenticated with check (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'athlete'
    and exists (select 1 from public.grit_access link
      where link.athlete_id = grit_athlete_workout_drafts.athlete_id
        and link.user_id = (select auth.uid()) and link.role = 'athlete')
  );
commit;
