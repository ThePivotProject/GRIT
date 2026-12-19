-- Idempotent training rewards; existing XP ledger remains authoritative.
begin;
alter table public.xp_logs drop constraint xp_logs_event_type_check;
alter table public.xp_logs add constraint xp_logs_event_type_check check(event_type in ('workout','outside_week','metric','breakthrough','turf','weak_training','weak_pillar_improvement','weak_test_pr','weak_badge'));
create function grit_private.turf_credit_training(target uuid,source text,key text,targets jsonb,bonus_only boolean) returns integer
language plpgsql security definer set search_path='' as $$
declare b public.grit_blueprints%rowtype; a public.turf_assessments%rowtype; hits jsonb; awarded integer; v_pillar text;
begin
 if source not in ('workout','outside_mission') or jsonb_typeof(targets) is distinct from 'array' then return 0;end if;
 select * into b from public.grit_blueprints where athlete_id=target and status='published';
 if b.latest_turf_assessment_id is null then return 0;end if;
 select * into a from public.turf_assessments where id=b.latest_turf_assessment_id and athlete_id=target and status='published';
 if a.id is null then return 0;end if;
 select coalesce(jsonb_agg(distinct x.value),'[]'::jsonb) into hits from jsonb_array_elements_text(targets) x where (a.priority_weak_pillars_json ? x.value);
 if jsonb_array_length(hits)=0 then if bonus_only then return 0;else awarded:=50;end if;else awarded:=100;end if;
 insert into public.weak_link_training_events(athlete_id,assessment_id,source_type,source_key,targeted_pillars,xp_awarded) values(target,a.id,source,key,hits,awarded) on conflict do nothing;
 if not found then return 0;end if;
 insert into public.xp_logs(athlete_id,event_type,event_key,points,details) values(target,'weak_training',source||':'||key,awarded,jsonb_build_object('assessment',a.id,'pillars',hits)) on conflict do nothing;
 if not found then raise exception 'Duplicate XP ledger event';end if;
 insert into public.athlete_xp as x(athlete_id,total,updated_at) values(target,awarded,now()) on conflict(athlete_id) do update set total=x.total+awarded,updated_at=now();
 for v_pillar in select value from jsonb_array_elements_text(hits) loop
  update public.weak_link_progress set sessions_since_retest=least(6,sessions_since_retest+1),updated_at=now() where athlete_id=target and weak_link_progress.pillar=v_pillar and last_retest_id=a.id;
 end loop;return awarded;
end $$;
revoke all on function grit_private.turf_credit_training(uuid,text,text,jsonb,boolean) from public,anon,authenticated;
create function grit_private.turf_mission_credit() returns trigger language plpgsql security definer set search_path='' as $$
declare b public.grit_blueprints%rowtype; targets jsonb;
begin
 select * into b from public.grit_blueprints where id=new.blueprint_id and status='published';if b.id is null then return new;end if;
 targets:=b.outside_3day_plan_json->(new.day_number-1)->'target_pillars';
 if jsonb_typeof(targets)='array' and jsonb_array_length(targets)>0 then perform grit_private.turf_credit_training(b.athlete_id,'outside_mission',new.blueprint_id::text||':'||new.week_start::text||':'||new.day_number::text,targets,false);end if;
 return new;
end $$;
revoke all on function grit_private.turf_mission_credit() from public,anon,authenticated;
create trigger turf_mission_credit after insert on public.grit_blueprint_missions for each row execute function grit_private.turf_mission_credit();
create function grit_private.turf_workout_credit() returns trigger language plpgsql security definer set search_path='' as $$
declare w public.grit_training%rowtype; targets jsonb;
begin
 select * into w from public.grit_training where id=new.training_id and athlete_id=new.athlete_id;
 if jsonb_typeof(w.exercises) is distinct from 'array' then return new;end if;
 select coalesce(jsonb_agg(distinct v.p),'[]'::jsonb) into targets from jsonb_array_elements(w.exercises) e cross join lateral jsonb_array_elements_text(case when jsonb_typeof(e->'target_pillars')='array' then e->'target_pillars' else '[]'::jsonb end) v(p);
 if jsonb_array_length(targets)>0 then perform grit_private.turf_credit_training(new.athlete_id,'workout',new.training_id::text,targets,true);end if;
 return new;
end $$;
revoke all on function grit_private.turf_workout_credit() from public,anon,authenticated;
create trigger turf_workout_credit after insert on public.grit_workout_completions for each row execute function grit_private.turf_workout_credit();
create or replace function public.grit_complete_today_workout(target uuid,workout uuid,checks jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare w public.grit_training%rowtype;added integer:=0;weak integer:=0;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'athlete' or not exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid() and l.role='athlete') then raise exception 'Athlete access required';end if;
 select * into w from public.grit_training where id=workout and athlete_id=target for update;
 if not found or w.scheduled_on is distinct from (now() at time zone 'America/Detroit')::date then raise exception 'Today’s assigned workout is unavailable';end if;
 if jsonb_typeof(w.exercises) is distinct from 'array' or jsonb_array_length(w.exercises)=0 or jsonb_typeof(checks) is distinct from 'array' or jsonb_array_length(checks)<>jsonb_array_length(w.exercises) or exists(select 1 from jsonb_array_elements(checks) c where c is distinct from 'true'::jsonb) then raise exception 'Complete each movement before finishing';end if;
 insert into public.grit_workout_completions(training_id,athlete_id) values(workout,target) on conflict do nothing;
 if found then
  insert into public.xp_logs(athlete_id,event_type,event_key,points) values(target,'workout',workout::text,100) on conflict do nothing;
  if found then insert into public.athlete_xp as x(athlete_id,total,updated_at) values(target,100,now()) on conflict(athlete_id) do update set total=x.total+100,updated_at=now();added:=100;end if;
  select coalesce(max(xp_awarded),0) into weak from public.weak_link_training_events where athlete_id=target and source_type='workout' and source_key=workout::text;
 end if;
 return jsonb_build_object('bonus_xp',added+weak,'priority_xp',weak);
end $$;
create or replace function public.grit_complete_blueprint_day(target uuid,day_number integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b public.grit_blueprints%rowtype;v_week date;completed integer;added integer:=0;weak integer:=0;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'athlete' or not exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid() and l.role='athlete') then raise exception 'Athlete access required';end if;
 if day_number is null or day_number not between 1 and 3 then raise exception 'Choose a valid day';end if;
 select * into b from public.grit_blueprints where athlete_id=target and status='published' for update;
 if not found or jsonb_typeof(b.outside_3day_plan_json->(day_number-1)->'items') is distinct from 'array' or jsonb_array_length(b.outside_3day_plan_json->(day_number-1)->'items')=0 then raise exception 'Mission unavailable';end if;
 v_week:=(now() at time zone 'America/Detroit')::date-(extract(isodow from now() at time zone 'America/Detroit')::integer-1);
 insert into public.grit_blueprint_missions(blueprint_id,week_start,day_number) values(b.id,v_week,day_number) on conflict do nothing;
 if found then select coalesce(max(xp_awarded),0) into weak from public.weak_link_training_events where athlete_id=target and source_type='outside_mission' and source_key=b.id::text||':'||v_week::text||':'||day_number::text;end if;
 select count(*) into completed from public.grit_blueprint_missions m where m.blueprint_id=b.id and m.week_start=v_week;
 if completed=3 then insert into public.xp_logs(athlete_id,event_type,event_key,points) values(target,'outside_week',v_week::text,150) on conflict do nothing;
  if found then insert into public.athlete_xp as x(athlete_id,total,updated_at) values(target,150,now()) on conflict(athlete_id) do update set total=x.total+150,updated_at=now();added:=150;end if;
 end if;
 return jsonb_build_object('completed',completed,'bonus_xp',added+weak,'weekly_bonus_xp',added,'priority_xp',weak,'week_start',v_week);
end $$;
create function public.grit_complete_turf_corrective(target uuid,plan_id uuid,checks jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare plan public.turf_corrective_plans%rowtype;assessment uuid;items jsonb;targets jsonb;key text;added integer;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'athlete' or not exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid() and l.role='athlete') then raise exception 'Athlete access required';end if;
 select * into plan from public.turf_corrective_plans where id=plan_id and athlete_id=target and status='published' and plan_type='single';
 select latest_turf_assessment_id into assessment from public.grit_blueprints where athlete_id=target and status='published';
 if plan.id is null or plan.assessment_id is distinct from assessment then raise exception 'Corrective workout unavailable';end if;
 items:=plan.plan_json->'days'->0->'items';
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)=0 or jsonb_typeof(checks) is distinct from 'array' or jsonb_array_length(checks)<>jsonb_array_length(items) or exists(select 1 from jsonb_array_elements(checks) c where c is distinct from 'true'::jsonb) then raise exception 'Complete each movement first';end if;
 select coalesce(jsonb_agg(distinct value->>'pillar'),'[]'::jsonb) into targets from jsonb_array_elements(items);
 key:='plan:'||plan.id::text||':'||(now() at time zone 'America/Detroit')::date::text;
 added:=grit_private.turf_credit_training(target,'workout',key,targets,false);
 return jsonb_build_object('bonus_xp',added);
end $$;
revoke all on function public.grit_complete_turf_corrective(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.grit_complete_turf_corrective(uuid,uuid,jsonb) to authenticated;
commit;
