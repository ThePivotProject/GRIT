begin;

create table public.grit_session_reflections (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  training_id uuid references public.grit_training(id) on delete set null,
  session_date date not null default current_date,
  workout_title text not null check (char_length(workout_title) between 1 and 160),
  grateful_for text check (grateful_for is null or char_length(grateful_for) <= 500),
  proud_of text check (proud_of is null or char_length(proud_of) <= 500),
  be_bold_movement text check (be_bold_movement is null or char_length(be_bold_movement) <= 140),
  learned text check (learned is null or char_length(learned) <= 1200),
  takeaway text check (takeaway is null or char_length(takeaway) <= 1200),
  homework_movement text check (homework_movement is null or char_length(homework_movement) <= 140),
  homework_levels jsonb check (
    homework_levels is null or
    (jsonb_typeof(homework_levels) = 'array' and jsonb_array_length(homework_levels) = 3 and pg_column_size(homework_levels) <= 4096)
  ),
  homework_due_on date,
  status text not null default 'in_progress' check (status in ('in_progress','complete')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index grit_session_reflections_athlete_recent
  on public.grit_session_reflections(athlete_id, created_at desc);

alter table public.grit_session_reflections enable row level security;
revoke all on public.grit_session_reflections from public, anon, authenticated;
grant select, insert, update on public.grit_session_reflections to authenticated;

create policy grit_session_reflections_read on public.grit_session_reflections for select to authenticated
  using (
    exists (select 1 from public.grit_access link
      where link.athlete_id = grit_session_reflections.athlete_id
        and link.user_id = (select auth.uid()) and link.role in ('athlete','family'))
    or ((select auth.jwt()->'app_metadata'->>'role') = 'coach'
      and exists (select 1 from public.grit_athletes athlete
        where athlete.id = grit_session_reflections.athlete_id
          and athlete.coach_id = (select auth.uid())))
  );

create policy grit_session_reflections_create on public.grit_session_reflections for insert to authenticated
  with check (
    coach_id = (select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role') = 'coach'
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id = grit_session_reflections.athlete_id
        and athlete.coach_id = (select auth.uid()))
  );

create policy grit_session_reflections_update on public.grit_session_reflections for update to authenticated
  using (
    (select auth.jwt()->'app_metadata'->>'role') = 'coach'
    and coach_id = (select auth.uid())
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id = grit_session_reflections.athlete_id
        and athlete.coach_id = (select auth.uid()))
  )
  with check (
    (select auth.jwt()->'app_metadata'->>'role') = 'coach'
    and coach_id = (select auth.uid())
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id = grit_session_reflections.athlete_id
        and athlete.coach_id = (select auth.uid()))
  );

comment on table public.grit_session_reflections is
  'Coach-recorded session opening and closeout prompts, with one movement assigned at three adjustable homework levels.';

commit;
