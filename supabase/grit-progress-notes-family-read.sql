begin;

drop policy if exists grit_athlete_progress_notes_read on public.grit_athlete_progress_notes;
create policy grit_athlete_progress_notes_read on public.grit_athlete_progress_notes for select to authenticated
  using (
    ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
      select 1 from public.grit_athletes athlete
      where athlete.id = grit_athlete_progress_notes.athlete_id and athlete.coach_id = (select auth.uid())
    ))
    or exists (
      select 1 from public.grit_access link
      where link.athlete_id = grit_athlete_progress_notes.athlete_id
        and link.user_id = (select auth.uid()) and link.role in ('athlete','family')
    )
  );

comment on table public.grit_athlete_progress_notes is
  'Dated GRIT progress notes visible to the athlete, linked family, and coach; write access remains coach-only.';

commit;
