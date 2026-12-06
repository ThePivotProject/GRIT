begin;

create table public.grit_appointments (
  source_event_id text primary key,
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  starts_at timestamptz not null
);
create index grit_appointments_athlete_start on public.grit_appointments(athlete_id, starts_at);

alter table public.grit_appointments enable row level security;
revoke all on public.grit_appointments from public, anon, authenticated;
grant select (athlete_id, starts_at) on public.grit_appointments to authenticated;

create policy grit_appointment_read on public.grit_appointments for select to authenticated
  using (
    ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
      select 1 from public.grit_athletes as a
      where a.id = grit_appointments.athlete_id and a.coach_id = (select auth.uid())
    ))
    or exists (
      select 1 from public.grit_access as link
      where link.athlete_id = grit_appointments.athlete_id and link.user_id = (select auth.uid())
    )
  );

commit;
