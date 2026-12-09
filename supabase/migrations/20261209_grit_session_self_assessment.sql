begin;

-- The score RPC needs a narrowly validated definer context for score edits and note upserts.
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

create table public.grit_session_self_scores (
  session_id uuid primary key references public.grit_session_logs(id) on delete cascade,
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  self_score smallint not null check (self_score between 0 and 70),
  submitted_at timestamptz not null default now()
);
alter table public.grit_session_self_scores enable row level security;
revoke all on public.grit_session_self_scores from public,anon,authenticated;
grant select,insert,update on public.grit_session_self_scores to authenticated;

create policy grit_session_self_score_read on public.grit_session_self_scores for select to authenticated
using (
  (
    (select auth.jwt()->'app_metadata'->>'role')='athlete'
    and exists (select 1 from public.grit_access link where link.user_id=(select auth.uid()) and link.role='athlete' and link.athlete_id=grit_session_self_scores.athlete_id)
  )
  or (
    (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes a where a.id=grit_session_self_scores.athlete_id and a.coach_id=(select auth.uid()))
  )
);
create policy grit_session_self_score_create on public.grit_session_self_scores for insert to authenticated
with check (
  (select auth.jwt()->'app_metadata'->>'role')='athlete'
  and exists (select 1 from public.grit_access link where link.user_id=(select auth.uid()) and link.role='athlete' and link.athlete_id=grit_session_self_scores.athlete_id)
  and exists (select 1 from public.grit_session_logs l where l.id=grit_session_self_scores.session_id and l.athlete_id=grit_session_self_scores.athlete_id)
);
create policy grit_session_self_score_update on public.grit_session_self_scores for update to authenticated
using (
  (select auth.jwt()->'app_metadata'->>'role')='athlete'
  and exists (select 1 from public.grit_access link where link.user_id=(select auth.uid()) and link.role='athlete' and link.athlete_id=grit_session_self_scores.athlete_id)
)
with check (
  (select auth.jwt()->'app_metadata'->>'role')='athlete'
  and exists (select 1 from public.grit_access link where link.user_id=(select auth.uid()) and link.role='athlete' and link.athlete_id=grit_session_self_scores.athlete_id)
  and exists (select 1 from public.grit_session_logs l where l.id=grit_session_self_scores.session_id and l.athlete_id=grit_session_self_scores.athlete_id)
);
comment on table public.grit_session_self_scores is 'One athlete-only self-rating per saved coach session; separate from coach score and excluded from team leaderboard totals.';

commit;
