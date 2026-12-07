begin;

alter table public.grit_self_reflections
  add column if not exists week_start date;

update public.grit_self_reflections
set week_start=date_trunc('week',timezone('America/Detroit',submitted_at))::date
where week_start is null;

alter table public.grit_self_reflections
  alter column week_start set not null;

create unique index if not exists grit_self_reflections_one_per_week
  on public.grit_self_reflections(athlete_id,week_start);

drop policy if exists grit_self_reflections_insert on public.grit_self_reflections;
create policy grit_self_reflections_insert on public.grit_self_reflections
  for insert to authenticated with check (
    week_start=date_trunc('week',timezone('America/Detroit',now()))::date
    and exists (
      select 1 from public.grit_access link
      where link.athlete_id=grit_self_reflections.athlete_id
        and link.user_id=(select auth.uid()) and link.role='athlete'
    )
  );

comment on column public.grit_self_reflections.week_start is 'The America/Detroit calendar week for the athlete weekly GRIT reflection.';

commit;
