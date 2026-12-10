begin;

alter table public.grit_session_logs
  add column if not exists extra_points smallint not null default 0;

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conname='grit_session_logs_extra_points_check'
      and conrelid='public.grit_session_logs'::regclass
  ) then
    alter table public.grit_session_logs
      add constraint grit_session_logs_extra_points_check
      check (extra_points between 0 and 1000);
  end if;
end $$;

-- Keep previous session totals intact while moving the old 30-point work
-- category into a 10-point category plus extra credit.
update public.grit_session_logs
set extra_points = greatest(0, effort - 10),
    effort = least(effort, 10),
    scale_max = 50,
    scale_step = 1
where scale_max = 70 and scale_start = 20;

alter table public.grit_session_logs drop column score_total;
alter table public.grit_session_logs
  add column score_total smallint generated always as (
    greatest(0, scale_start + effort + attitude + resilience + extra_points - coalesce(deductions,0))
  ) stored;

alter table public.grit_session_self_scores
  drop constraint if exists grit_session_self_scores_self_score_check;
alter table public.grit_session_self_scores
  add constraint grit_session_self_scores_self_score_check
  check (self_score between 0 and 1000);

alter table public.grit_display
  add column if not exists score_bonus smallint not null default 0;
alter table public.grit_display
  drop constraint if exists grit_display_score_bonus_check;
alter table public.grit_display
  add constraint grit_display_score_bonus_check check (score_bonus between 0 and 1000);
grant select (score_bonus) on public.grit_display to anon;
grant update (score_bonus) on public.grit_display to authenticated;

create or replace function public.grit_save_score_v2(
  p_record_id uuid,
  p_athlete_id uuid,
  p_effort smallint,
  p_attitude smallint,
  p_resilience smallint,
  p_deductions smallint,
  p_extra_points smallint,
  p_focus_movement text,
  p_focus_progress smallint,
  p_private_note text
) returns void
language plpgsql
security definer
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
  if p_effort not between 0 and 10 or p_attitude not between 0 and 10
    or p_resilience not between 0 and 10 or p_extra_points not between 0 and 1000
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
    (id,athlete_id,scale_max,scale_start,scale_step,effort,attitude,resilience,deductions,extra_points,focus_movement,focus_progress)
  values (p_record_id,p_athlete_id,50,20,1,p_effort,p_attitude,p_resilience,p_deductions,p_extra_points,
    nullif(btrim(p_focus_movement),''),p_focus_progress)
  on conflict (id) do update set effort=excluded.effort,attitude=excluded.attitude,resilience=excluded.resilience,
    deductions=excluded.deductions,extra_points=excluded.extra_points,focus_movement=excluded.focus_movement,
    focus_progress=excluded.focus_progress
  where public.grit_session_logs.athlete_id=excluded.athlete_id;

  if char_length(btrim(coalesce(p_private_note,'')))>0 then
    insert into public.grit_coach_notes(athlete_id,session_id,body)
      values(p_athlete_id,p_record_id,btrim(p_private_note))
    on conflict (session_id) do update set body=excluded.body;
  end if;
end;
$$;

-- Support already-open app tabs while they refresh to the new scoring UI.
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
security definer
set search_path = ''
as $$
begin
  if p_effort not between 0 and 30 then
    raise exception 'Score values are outside the permitted range';
  end if;
  perform public.grit_save_score_v2(
    p_record_id,p_athlete_id,least(p_effort,10),p_attitude,p_resilience,p_deductions,
    greatest(p_effort-10,0),p_focus_movement,p_focus_progress,p_private_note
  );
end;
$$;

revoke all on function public.grit_save_score_v2(uuid,uuid,smallint,smallint,smallint,smallint,smallint,text,smallint,text) from public,anon,authenticated;
grant execute on function public.grit_save_score_v2(uuid,uuid,smallint,smallint,smallint,smallint,smallint,text,smallint,text) to authenticated;
revoke all on function public.grit_save_score_v2(uuid,uuid,smallint,smallint,smallint,smallint,text,smallint,text) from public,anon,authenticated;
grant execute on function public.grit_save_score_v2(uuid,uuid,smallint,smallint,smallint,smallint,text,smallint,text) to authenticated;

comment on column public.grit_session_logs.extra_points is
  'Coach-awarded extra credit for positive response and encouragement; does not raise the 10-point category caps.';
comment on column public.grit_display.score_bonus is
  'Live extra-credit points shown on the paired gym display.';

commit;
