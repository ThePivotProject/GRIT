begin;

alter table public.grit_display
  add column grit_run_name text not null default 'GRIT Run'
    check (char_length(grit_run_name) between 1 and 100),
  add column grit_run_duration smallint not null default 30
    check (grit_run_duration in (30,45,60)),
  add column grit_run_status text not null default 'idle'
    check (grit_run_status in ('idle','running','complete','stopped')),
  add column grit_run_started_at timestamptz,
  add column grit_run_elapsed_ms integer not null default 0
    check (grit_run_elapsed_ms between 0 and 60000);

grant select (grit_run_name, grit_run_duration, grit_run_status, grit_run_started_at, grit_run_elapsed_ms)
  on public.grit_display to anon;
grant update (grit_run_name, grit_run_duration, grit_run_status, grit_run_started_at, grit_run_elapsed_ms)
  on public.grit_display to authenticated;

create table public.grit_run_results (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  athlete_name text not null check (char_length(athlete_name) between 1 and 100),
  run_name text not null check (char_length(run_name) between 1 and 100),
  duration_seconds smallint not null check (duration_seconds in (30,45,60)),
  elapsed_ms integer not null check (elapsed_ms between 0 and duration_seconds * 1000),
  completed boolean not null default false,
  started_at timestamptz not null,
  recorded_at timestamptz not null default now(),
  recorded_by uuid not null references auth.users(id)
);

alter table public.grit_run_results enable row level security;
revoke all on public.grit_run_results from public, anon, authenticated;
grant select, insert on public.grit_run_results to authenticated;

create policy grit_run_results_read on public.grit_run_results for select to authenticated
  using (
    (coach_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role') = 'coach')
    or exists (
      select 1 from public.grit_access link
      join public.grit_athletes own_athlete on own_athlete.id = link.athlete_id
      where link.user_id = (select auth.uid()) and own_athlete.coach_id = grit_run_results.coach_id
    )
  );

create policy grit_run_results_create on public.grit_run_results for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (
      ((select auth.jwt()->'app_metadata'->>'role') = 'coach'
        and coach_id = (select auth.uid())
        and exists (select 1 from public.grit_athletes athlete
          where athlete.id = grit_run_results.athlete_id and athlete.coach_id = (select auth.uid())
            and athlete.display_name = grit_run_results.athlete_name))
      or exists (
        select 1 from public.grit_athletes athlete
        join public.grit_access link on link.athlete_id = athlete.id
        where athlete.id = grit_run_results.athlete_id and athlete.coach_id = grit_run_results.coach_id
          and athlete.display_name = grit_run_results.athlete_name and link.user_id = (select auth.uid())
          and link.role = 'athlete'
      )
    )
  );

create index grit_run_leaderboard_idx
  on public.grit_run_results(coach_id, run_name, duration_seconds, completed, elapsed_ms, recorded_at);
create index grit_run_athlete_idx on public.grit_run_results(athlete_id, recorded_at desc);

commit;
