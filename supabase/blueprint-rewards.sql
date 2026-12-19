-- Run after blueprint-foundation.sql. Awards are self-reported training and recorded tests.
begin;
alter table public.xp_logs add column details jsonb not null default '{}'::jsonb;
create table public.grit_turf_completions (
 athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 session_number smallint not null check(session_number between 1 and 3),
 facility_day date not null, completed_at timestamptz not null default now(),
 primary key(athlete_id,facility_day)
);
create table public.grit_breakthrough_highwater (
 athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 test text not null, unit text not null, best numeric not null,
 primary key(athlete_id,test,unit)
);
alter table public.grit_turf_completions enable row level security;
alter table public.grit_breakthrough_highwater enable row level security;
revoke all on public.grit_turf_completions,public.grit_breakthrough_highwater from public,anon,authenticated;
-- Clients do not write these tables: the authenticated RPC validates the record.
create function public.grit_complete_turf(target uuid, session_number integer, checks jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare today_date date; awarded integer:=0;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'athlete'
 or not exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid() and l.role='athlete') then raise exception 'Athlete access required';end if;
 if session_number is null or session_number not between 1 and 3 or jsonb_typeof(checks) is distinct from 'array' or jsonb_array_length(checks)<>6
 or exists(select 1 from jsonb_array_elements(checks) c where c is distinct from 'true'::jsonb) then raise exception 'Complete all six session phases first';end if;
 today_date:=(now() at time zone 'America/Detroit')::date;
 insert into public.grit_turf_completions(athlete_id,session_number,facility_day) values(target,session_number,today_date) on conflict do nothing;
 if found then
  insert into public.xp_logs(athlete_id,event_type,event_key,points) values(target,'turf',today_date::text,50) on conflict do nothing;
  if found then insert into public.athlete_xp as x(athlete_id,total,updated_at) values(target,50,now()) on conflict(athlete_id) do update set total=x.total+50,updated_at=now();awarded:=50;end if;
 end if;
 return jsonb_build_object('bonus_xp',awarded,'day',today_date);
end $$;
revoke all on function public.grit_complete_turf(uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.grit_complete_turf(uuid,integer,jsonb) to authenticated;

-- This records a new high-water mark only for a published, explicitly selected
-- badge and matching baseline test/unit. A correction downward cannot be used
-- to earn another award for a previously reached result.
create function public.grit_award_breakthrough_xp() returns trigger
language plpgsql security definer set search_path='' as $$
declare b public.grit_blueprints%rowtype; base numeric; prior numeric; lower_better boolean; badge text; improved boolean; delta numeric; key text;
begin
 if tg_op='UPDATE' and new.value is not distinct from old.value and new.unit is not distinct from old.unit then return new;end if;
 -- A changed personal-best entry is a recorded test. The distinct-result key
 -- makes repeated saves idempotent, including later edits back to a prior value.
 insert into public.xp_logs(athlete_id,event_type,event_key,points,details)
 values(new.athlete_id,'metric','pb:'||new.test||':'||new.unit||':'||new.value::text,100,jsonb_build_object('test',new.test,'value',new.value,'unit',new.unit)) on conflict do nothing;
 if found then insert into public.athlete_xp as x(athlete_id,total,updated_at) values(new.athlete_id,100,now()) on conflict(athlete_id) do update set total=x.total+100,updated_at=now();end if;
 badge:=case new.test when 'pitch_velocity' then 'pitch_velo' when 'hitter_velocity' then 'exit_velo' when 'dash_40_yard' then 'dash40' when 'shuttle_5_10_5' then 'agility' when 'vertical_jump' then 'vertical' when 'broad_jump' then 'broad' else null end;
 if badge is null then return new;end if;
 perform 1 from public.grit_athletes where id=new.athlete_id for update;
 select * into b from public.grit_blueprints where athlete_id=new.athlete_id and status='published';
 if b.id is null or not (b.unlock_badges_json ? badge) then return new;end if;
 select (v->>'value')::numeric into base from jsonb_array_elements(b.metrics_snapshot_json) v
 where v->>'test'=new.test and v->>'unit'=new.unit and v->>'value' ~ '^[0-9]+([.][0-9]+)?$' limit 1;
 if base is null then return new;end if;
 lower_better:=new.test in ('dash_40_yard','shuttle_5_10_5');
 select best into prior from public.grit_breakthrough_highwater where athlete_id=new.athlete_id and test=new.test and unit=new.unit;
 if prior is null then prior:=base;end if;
 if tg_op='UPDATE' and old.unit=new.unit then prior:=case when lower_better then least(prior,old.value) else greatest(prior,old.value) end;end if;
 prior:=case when lower_better then least(prior,base) else greatest(prior,base) end;
 improved:=case when lower_better then new.value<prior else new.value>prior end;
 insert into public.grit_breakthrough_highwater as h(athlete_id,test,unit,best) values(new.athlete_id,new.test,new.unit,case when improved then new.value else prior end)
 on conflict(athlete_id,test,unit) do update set best=case when lower_better then least(h.best,excluded.best) else greatest(h.best,excluded.best) end;
 if improved then
  delta:=case when lower_better then base-new.value else new.value-base end;
  key:=new.test||':'||new.unit||':'||new.value::text;
  insert into public.xp_logs(athlete_id,event_type,event_key,points,details) values(new.athlete_id,'breakthrough',key,250,jsonb_build_object('test',new.test,'gain',delta,'unit',new.unit,'value',new.value)) on conflict do nothing;
  if found then insert into public.athlete_xp as x(athlete_id,total,updated_at) values(new.athlete_id,250,now()) on conflict(athlete_id) do update set total=x.total+250,updated_at=now();end if;
 end if;
 return new;
end $$;
revoke all on function public.grit_award_breakthrough_xp() from public,anon,authenticated;
create trigger grit_breakthrough_xp_after_write after insert or update on public.grit_athlete_personal_bests for each row execute function public.grit_award_breakthrough_xp();

create function public.grit_streak_count(target uuid) returns integer
language plpgsql stable security definer set search_path='' as $$
declare current_week date; candidate date; n integer:=0; w date;
begin
 if auth.uid() is null or not (
  exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid()) or
  ((auth.jwt()->'app_metadata'->>'role')='coach' and exists(select 1 from public.grit_athletes a where a.id=target and a.coach_id=auth.uid()))
 ) then raise exception 'Athlete access required';end if;
 current_week:=date_trunc('week',now() at time zone 'America/Detroit')::date;
 select max(date_trunc('week',awarded_at at time zone 'America/Detroit')::date) into candidate from public.xp_logs where athlete_id=target;
 if candidate is null or candidate<current_week-7 then return 0;end if;
 for w in select distinct date_trunc('week',awarded_at at time zone 'America/Detroit')::date from public.xp_logs where athlete_id=target order by 1 desc loop
  exit when w<>candidate;n:=n+1;candidate:=candidate-7;
 end loop;
 return n;
end $$;
revoke all on function public.grit_streak_count(uuid) from public,anon,authenticated;
grant execute on function public.grit_streak_count(uuid) to authenticated;
-- Private helper used only by authorized aggregate RPCs.
create function public.grit_internal_streak(target uuid) returns integer
language plpgsql stable set search_path='' as $$
declare current_week date; candidate date; n integer:=0; w date;
begin
 current_week:=date_trunc('week',now() at time zone 'America/Detroit')::date;
 select max(date_trunc('week',awarded_at at time zone 'America/Detroit')::date) into candidate from public.xp_logs where athlete_id=target;
 if candidate is null or candidate<current_week-7 then return 0;end if;
 for w in select distinct date_trunc('week',awarded_at at time zone 'America/Detroit')::date from public.xp_logs where athlete_id=target order by 1 desc loop
  exit when w<>candidate;n:=n+1;candidate:=candidate-7;
 end loop;return n;
end $$;
revoke all on function public.grit_internal_streak(uuid) from public,anon,authenticated;

-- Roster scope is the same as the existing GRIT weekly leaderboard. Athletes
-- without a published age division are excluded rather than estimated.
create function public.grit_blueprint_leaderboard(target uuid, metric text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare coach uuid; division text;
begin
 if auth.uid() is null or not (
  exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid()) or
  ((auth.jwt()->'app_metadata'->>'role')='coach' and exists(select 1 from public.grit_athletes a where a.id=target and a.coach_id=auth.uid()))
 ) then raise exception 'Athlete access required';end if;
 if metric not in ('pitch_velocity','broad_jump','hitter_velocity','shuttle_5_10_5','dash_20_yard','dash_40_yard','vertical_jump') then raise exception 'Unknown test';end if;
 select a.coach_id,b.age_division into coach,division from public.grit_athletes a left join public.grit_blueprints b on b.athlete_id=a.id and b.status='published' where a.id=target;
 if division is null then return jsonb_build_object('age_division',null,'rows','[]'::jsonb);end if;
 return jsonb_build_object('age_division',division,'rows',coalesce((select jsonb_agg(jsonb_build_object('athlete_id',a.id,'name',a.display_name,'sport',a.sport,'xp',coalesce(x.total,0),'streak',public.grit_internal_streak(a.id),'value',p.value,'unit',p.unit,'own',a.id=target) order by coalesce(x.total,0) desc,a.display_name)
 from public.grit_athletes a join public.grit_blueprints b on b.athlete_id=a.id and b.status='published' and b.age_division=division
 left join public.athlete_xp x on x.athlete_id=a.id left join public.grit_athlete_personal_bests p on p.athlete_id=a.id and p.test=metric where a.coach_id=coach),'[]'::jsonb));
end $$;
revoke all on function public.grit_blueprint_leaderboard(uuid,text) from public,anon,authenticated;
grant execute on function public.grit_blueprint_leaderboard(uuid,text) to authenticated;

create function public.grit_roster_pulse() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare week_day date;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'coach' then raise exception 'Coach access required';end if;
 week_day:=date_trunc('week',now() at time zone 'America/Detroit')::date;
 return coalesce((select jsonb_agg(jsonb_build_object('athlete_id',a.id,'name',a.display_name,'sport',a.sport,'position',a.position,'badges',coalesce(b.unlock_badges_json,'[]'::jsonb),'missions',coalesce(m.n,0),'xp',coalesce(x.total,0),'streak',public.grit_internal_streak(a.id)) order by a.display_name)
 from public.grit_athletes a left join public.grit_blueprints b on b.athlete_id=a.id and b.status='published'
 left join public.athlete_xp x on x.athlete_id=a.id left join lateral (select count(*) n from public.grit_blueprint_missions m where m.blueprint_id=b.id and m.week_start=week_day) m on true where a.coach_id=auth.uid()),'[]'::jsonb);
end $$;
revoke all on function public.grit_roster_pulse() from public,anon,authenticated;
grant execute on function public.grit_roster_pulse() to authenticated;
commit;
