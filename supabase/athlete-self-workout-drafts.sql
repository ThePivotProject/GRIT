-- Athlete-owned workout drafts. These are deliberately separate from
-- coach-assigned grit_training rows and are never visible to family accounts.
create table if not exists public.grit_athlete_workout_drafts (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  scheduled_on date not null default current_date,
  title text not null check (char_length(title) between 1 and 120),
  exercises jsonb not null check (
    jsonb_typeof(exercises) = 'array'
    and jsonb_array_length(exercises) = 4
    and pg_column_size(exercises) <= 32768
  ),
  created_at timestamptz not null default now()
);

create index if not exists grit_athlete_workout_drafts_owner_date_idx
  on public.grit_athlete_workout_drafts (athlete_id, scheduled_on desc);

alter table public.grit_athlete_workout_drafts enable row level security;
revoke all on public.grit_athlete_workout_drafts from public, anon, authenticated;
grant select, insert, delete on public.grit_athlete_workout_drafts to authenticated;

drop policy if exists grit_self_workout_athlete_manage on public.grit_athlete_workout_drafts;
create policy grit_self_workout_athlete_manage
  on public.grit_athlete_workout_drafts
  for all to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'athlete'
    and exists (
      select 1 from public.grit_access link
      where link.athlete_id = grit_athlete_workout_drafts.athlete_id
        and link.user_id = (select auth.uid())
        and link.role = 'athlete'
    )
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'athlete'
    and exists (
      select 1 from public.grit_access link
      where link.athlete_id = grit_athlete_workout_drafts.athlete_id
        and link.user_id = (select auth.uid())
        and link.role = 'athlete'
    )
  );

drop policy if exists grit_self_workout_coach_read on public.grit_athlete_workout_drafts;
create policy grit_self_workout_coach_read
  on public.grit_athlete_workout_drafts
  for select to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'coach'
    and exists (
      select 1 from public.grit_athletes athlete
      where athlete.id = grit_athlete_workout_drafts.athlete_id
        and athlete.coach_id = (select auth.uid())
    )
  );
