begin;

create table public.grit_homework_assignments (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  due_on date not null,
  options jsonb not null check (
    jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) = 3
    and pg_column_size(options) <= 32768
  ),
  assigned_at timestamptz not null default now(),
  selected_option smallint check (selected_option between 1 and 3),
  study_exercise text check (study_exercise is null or char_length(study_exercise) <= 140),
  study_response text check (study_response is null or char_length(study_response) <= 12000),
  favorite_movement text check (favorite_movement is null or char_length(favorite_movement) <= 140),
  athlete_ideas text check (athlete_ideas is null or char_length(athlete_ideas) <= 2000),
  submitted_at timestamptz,
  check (selected_option is null or study_exercise is not null or study_response is null)
);

create index grit_homework_by_athlete on public.grit_homework_assignments(athlete_id, assigned_at desc);
alter table public.grit_homework_assignments enable row level security;
revoke all on public.grit_homework_assignments from public, anon, authenticated;
grant select, insert, delete on public.grit_homework_assignments to authenticated;
grant update (selected_option, study_exercise, study_response, submitted_at, favorite_movement, athlete_ideas)
  on public.grit_homework_assignments to authenticated;

create policy grit_homework_coach_manage on public.grit_homework_assignments for all to authenticated
  using (
    (select auth.jwt()->'app_metadata'->>'role') = 'coach'
    and exists (select 1 from public.grit_athletes a
      where a.id = grit_homework_assignments.athlete_id and a.coach_id = (select auth.uid()))
  )
  with check (
    (select auth.jwt()->'app_metadata'->>'role') = 'coach'
    and exists (select 1 from public.grit_athletes a
      where a.id = grit_homework_assignments.athlete_id and a.coach_id = (select auth.uid()))
  );

create policy grit_homework_linked_read on public.grit_homework_assignments for select to authenticated
  using (exists (select 1 from public.grit_access link
    where link.athlete_id = grit_homework_assignments.athlete_id and link.user_id = (select auth.uid())));

create policy grit_homework_athlete_submit on public.grit_homework_assignments for update to authenticated
  using (exists (select 1 from public.grit_access link
    where link.athlete_id = grit_homework_assignments.athlete_id
      and link.user_id = (select auth.uid()) and link.role = 'athlete'))
  with check (exists (select 1 from public.grit_access link
    where link.athlete_id = grit_homework_assignments.athlete_id
      and link.user_id = (select auth.uid()) and link.role = 'athlete'));

commit;
