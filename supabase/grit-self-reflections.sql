begin;

create table if not exists public.grit_self_reflections (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  effort smallint not null check (effort between 1 and 5),
  focus smallint not null check (focus between 1 and 5),
  discipline smallint not null check (discipline between 1 and 5),
  hope smallint not null check (hope between 1 and 5),
  reset_speed text not null check (reset_speed in ('no_dip','next_rep','within_set','next_set','later','not_yet')),
  week_context text not null check (week_context in ('lighter','typical','heavier','private')),
  submitted_at timestamptz not null default now()
);

create index if not exists grit_self_reflections_recent
  on public.grit_self_reflections (athlete_id, submitted_at desc);

alter table public.grit_self_reflections enable row level security;
revoke all on public.grit_self_reflections from public, anon, authenticated;
grant select, insert on public.grit_self_reflections to authenticated;

drop policy if exists grit_self_reflections_read on public.grit_self_reflections;
create policy grit_self_reflections_read on public.grit_self_reflections for select to authenticated
  using (
    exists (
      select 1 from public.grit_access link
      where link.athlete_id = grit_self_reflections.athlete_id
        and link.user_id = (select auth.uid()) and link.role = 'athlete'
    )
    or ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
      select 1 from public.grit_athletes athlete
      where athlete.id = grit_self_reflections.athlete_id and athlete.coach_id = (select auth.uid())
    ))
  );

drop policy if exists grit_self_reflections_insert on public.grit_self_reflections;
create policy grit_self_reflections_insert on public.grit_self_reflections for insert to authenticated
  with check (exists (
    select 1 from public.grit_access link
    where link.athlete_id = grit_self_reflections.athlete_id
      and link.user_id = (select auth.uid()) and link.role = 'athlete'
  ));

comment on table public.grit_self_reflections is
  'Private athlete self-checks for personal GRIT trend; readable by that athlete and their coach only.';

commit;
