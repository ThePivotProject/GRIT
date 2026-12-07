begin;

-- Stop athlete self-service workout drafting. Preserve old records for coach review only.
revoke all on public.grit_athlete_workout_drafts from public,anon,authenticated;
grant select on public.grit_athlete_workout_drafts to authenticated;
drop policy if exists grit_self_workout_athlete_manage on public.grit_athlete_workout_drafts;

create table if not exists public.grit_program_requests (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  submitted_by uuid not null references auth.users(id) on delete cascade,
  submitted_by_role text not null check (submitted_by_role in ('athlete','family')),
  request_type text not null check (request_type in ('workout','offseason','inseason','injury_prevention','sport_specific')),
  request_notes text check (request_notes is null or char_length(request_notes)<=1000),
  status text not null default 'pending' check (status in ('pending','in_progress','complete')),
  coach_response text check (coach_response is null or char_length(coach_response)<=600),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists grit_program_requests_coach_queue
  on public.grit_program_requests(status,submitted_at);
create index if not exists grit_program_requests_requester
  on public.grit_program_requests(submitted_by,submitted_at desc);

alter table public.grit_program_requests enable row level security;
revoke all on public.grit_program_requests from public,anon,authenticated;
grant select,insert on public.grit_program_requests to authenticated;
grant update(status,coach_response,reviewed_at) on public.grit_program_requests to authenticated;

create policy grit_program_requests_read on public.grit_program_requests for select to authenticated using (
  (
    submitted_by=(select auth.uid())
    and exists (select 1 from public.grit_access link
      where link.athlete_id=grit_program_requests.athlete_id
        and link.user_id=(select auth.uid()) and link.role=submitted_by_role)
  )
  or (
    (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id=grit_program_requests.athlete_id and athlete.coach_id=(select auth.uid()))
  )
);

create policy grit_program_requests_submit on public.grit_program_requests for insert to authenticated with check (
  submitted_by=(select auth.uid()) and status='pending' and reviewed_at is null and coach_response is null
  and (
    (submitted_by_role='athlete'
      and (select auth.jwt()->'app_metadata'->>'role')='athlete'
      and exists (select 1 from public.grit_access link where link.athlete_id=grit_program_requests.athlete_id
        and link.user_id=(select auth.uid()) and link.role='athlete'))
    or
    (submitted_by_role='family'
      and (select auth.jwt()->'app_metadata'->>'grit_pin_family')='true'
      and exists (select 1 from public.grit_access link where link.athlete_id=grit_program_requests.athlete_id
        and link.user_id=(select auth.uid()) and link.role='family'))
  )
);

create policy grit_program_requests_coach_update on public.grit_program_requests for update to authenticated
  using (
    (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id=grit_program_requests.athlete_id and athlete.coach_id=(select auth.uid()))
  )
  with check (
    (select auth.jwt()->'app_metadata'->>'role')='coach'
    and status in ('in_progress','complete')
    and exists (select 1 from public.grit_athletes athlete
      where athlete.id=grit_program_requests.athlete_id and athlete.coach_id=(select auth.uid()))
  );

comment on table public.grit_program_requests is 'Athlete and linked-family requests for coach-created GRIT workouts and programs.';
comment on column public.grit_program_requests.coach_response is 'Coach reply visible only to the submitting linked athlete or family account.';

commit;
