begin;

alter table public.grit_session_logs
  add column if not exists deductions smallint not null default 0 check (deductions between 0 and 10000),
  add column if not exists focus_movement text check (focus_movement is null or char_length(focus_movement) <= 120),
  add column if not exists focus_progress smallint check (focus_progress is null or focus_progress between 0 and 5),
  add column if not exists score_total smallint generated always as (
    greatest(0, scale_start + effort + attitude + resilience - coalesce(deductions,0))
  ) stored;

alter table public.grit_display
  add column if not exists score_deductions smallint not null default 0 check (score_deductions between 0 and 10000);

create or replace function public.grit_save_score_v2(
  p_record_id uuid,
  p_athlete_id uuid,
  p_effort smallint,
  p_attitude smallint,
  p_resilience smallint,
  p_deductions smallint,
  p_focus_movement text,
  p_focus_progress smallint,
  p_private_note text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.jwt()->'app_metadata'->>'role') is distinct from 'coach'
    or not exists (
      select 1 from public.grit_athletes a
      where a.id=p_athlete_id and a.coach_id=(select auth.uid())
    ) then
    raise exception 'Coach access to this athlete is required';
  end if;
  if p_effort not between 0 and 30 or p_attitude not between 0 and 10 or p_resilience not between 0 and 10
    or p_deductions not between 0 and 10000 then
    raise exception 'Score values are outside the permitted range';
  end if;
  if p_focus_progress is not null and p_focus_progress not between 0 and 5 then
    raise exception 'Focus progress must be between 0 and 5';
  end if;
  if char_length(coalesce(p_focus_movement,''))>120 or char_length(coalesce(p_private_note,''))>4000 then
    raise exception 'Focus movement or coach note is too long';
  end if;
  if exists (select 1 from public.grit_session_logs l where l.id=p_record_id and l.athlete_id<>p_athlete_id) then
    raise exception 'This score record belongs to a different athlete';
  end if;
  insert into public.grit_session_logs
    (id,athlete_id,scale_max,scale_start,scale_step,effort,attitude,resilience,deductions,focus_movement,focus_progress)
  values (p_record_id,p_athlete_id,70,20,5,p_effort,p_attitude,p_resilience,p_deductions,nullif(btrim(p_focus_movement),''),p_focus_progress)
  on conflict (id) do update set effort=excluded.effort,attitude=excluded.attitude,resilience=excluded.resilience,
    deductions=excluded.deductions,focus_movement=excluded.focus_movement,focus_progress=excluded.focus_progress
  where public.grit_session_logs.athlete_id=excluded.athlete_id;

  if char_length(btrim(coalesce(p_private_note,'')))>0 then
    insert into public.grit_coach_notes(athlete_id,session_id,body)
      values(p_athlete_id,p_record_id,btrim(p_private_note))
    on conflict (session_id) do update set body=excluded.body;
  end if;
end;
$$;
revoke all on function public.grit_save_score_v2(uuid,uuid,smallint,smallint,smallint,smallint,text,smallint,text) from public,anon,authenticated;
grant execute on function public.grit_save_score_v2(uuid,uuid,smallint,smallint,smallint,smallint,text,smallint,text) to authenticated;

create or replace function public.grit_weekly_leaderboard(target_athlete_id uuid)
returns table(
  athlete_id uuid,
  display_name text,
  sport text,
  week_score numeric,
  prior_week_score numeric,
  session_count bigint,
  focus_movement text,
  focus_progress numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller_coach_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in is required';
  end if;

  if (select auth.jwt()->'app_metadata'->>'role')='coach' then
    select a.coach_id into caller_coach_id
    from public.grit_athletes a
    where a.id=target_athlete_id and a.coach_id=(select auth.uid());
  else
    select a.coach_id into caller_coach_id
    from public.grit_access link
    join public.grit_athletes a on a.id=link.athlete_id
    where link.user_id=(select auth.uid())
      and link.athlete_id=target_athlete_id
      and link.role in ('athlete','family')
    limit 1;
  end if;

  if caller_coach_id is null then
    raise exception 'You are not linked to this athlete';
  end if;

  return query
  with score_windows as (
    select l.athlete_id,
      round(avg(l.score_total) filter (where l.logged_at >= now()-interval '7 days'),1) as week_score,
      round(avg(l.score_total) filter (where l.logged_at >= now()-interval '14 days' and l.logged_at < now()-interval '7 days'),1) as prior_week_score,
      count(*) filter (where l.logged_at >= now()-interval '7 days') as session_count,
      round(avg(l.focus_progress) filter (where l.logged_at >= now()-interval '7 days' and l.focus_progress is not null),1) as focus_progress,
      (select l2.focus_movement from public.grit_session_logs l2
        where l2.athlete_id=l.athlete_id and l2.logged_at >= now()-interval '7 days' and l2.focus_movement is not null
        order by l2.logged_at desc limit 1) as focus_movement
    from public.grit_session_logs l
    join public.grit_athletes athlete on athlete.id=l.athlete_id and athlete.coach_id=caller_coach_id
    where l.logged_at >= now()-interval '14 days'
    group by l.athlete_id
  )
  select athlete.id,athlete.display_name,athlete.sport,score_windows.week_score,score_windows.prior_week_score,
    coalesce(score_windows.session_count,0),score_windows.focus_movement,score_windows.focus_progress
  from public.grit_athletes athlete
  left join score_windows on score_windows.athlete_id=athlete.id
  where athlete.coach_id=caller_coach_id
  order by score_windows.week_score desc nulls last, athlete.display_name;
end;
$$;
revoke all on function public.grit_weekly_leaderboard(uuid) from public,anon,authenticated;
grant execute on function public.grit_weekly_leaderboard(uuid) to authenticated;
comment on function public.grit_weekly_leaderboard(uuid) is 'Returns only same-coach roster identities and seven-day aggregate scores plus week-over-week and monthly-focus trend markers.';

commit;
