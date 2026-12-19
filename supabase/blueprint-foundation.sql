-- GRIT Blueprint storage and scoped, transactional publishing and outside-mission XP.
-- Apply only after review against the target deployment and all integration tests.
-- Breakthrough and Turf XP require separate verified event integration.
begin;
alter table public.grit_athletes add column if not exists has_seen_blueprint_welcome boolean not null default false;
create table public.grit_blueprints (
 id uuid primary key default gen_random_uuid(),
 athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 coach_id uuid not null references auth.users(id),
 coach_overview_note text not null default '',
 strengths_json jsonb not null default '[]'::jsonb check(jsonb_typeof(strengths_json)='array'),
 growth_priorities_json jsonb not null default '[]'::jsonb check(jsonb_typeof(growth_priorities_json)='array'),
 mindset_tempo_cues jsonb not null default '[]'::jsonb check(jsonb_typeof(mindset_tempo_cues)='array'),
 unlock_badges_json jsonb not null default '[]'::jsonb check(jsonb_typeof(unlock_badges_json)='array'),
 longevity_plan_text text not null default '', sport_focus_text text not null default '',
 outside_3day_plan_json jsonb not null default '[]'::jsonb check(jsonb_typeof(outside_3day_plan_json)='array'),
 metrics_snapshot_json jsonb not null default '[]'::jsonb check(jsonb_typeof(metrics_snapshot_json)='array'),
 age_division text check(age_division in ('12 & Under','13 & Over')),
 status text not null default 'draft' check(status in ('draft','published')),
 published_at timestamptz, updated_at timestamptz not null default now(),
 check((status='draft' and published_at is null) or (status='published' and published_at is not null))
);
create unique index grit_blueprint_draft_one on public.grit_blueprints(athlete_id) where status='draft';
create unique index grit_blueprint_published_one on public.grit_blueprints(athlete_id) where status='published';
create table public.grit_blueprint_missions (
 blueprint_id uuid not null references public.grit_blueprints(id) on delete cascade,
 week_start date not null, day_number smallint not null check(day_number between 1 and 3),
 completed_at timestamptz not null default now(), primary key(blueprint_id,week_start,day_number)
);
create table public.athlete_xp (
 athlete_id uuid primary key references public.grit_athletes(id) on delete cascade,
 total integer not null default 0 check(total>=0), updated_at timestamptz not null default now()
);
create table public.xp_logs (
 id uuid primary key default gen_random_uuid(),
 athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 event_type text not null check(event_type in ('workout','outside_week','metric','breakthrough','turf')),
 event_key text not null check(char_length(event_key) between 1 and 200),
 points integer not null check(points>0), awarded_at timestamptz not null default now(),
 unique(athlete_id,event_type,event_key)
);
alter table public.grit_blueprints enable row level security;
alter table public.grit_blueprint_missions enable row level security;
alter table public.athlete_xp enable row level security;
alter table public.xp_logs enable row level security;
revoke all on public.grit_blueprints, public.grit_blueprint_missions, public.athlete_xp, public.xp_logs from public,anon,authenticated;
grant select on public.grit_blueprints, public.grit_blueprint_missions, public.athlete_xp, public.xp_logs to authenticated;
grant insert,update,delete on public.grit_blueprints to authenticated;
create policy blueprint_read on public.grit_blueprints for select to authenticated using (
 (coach_id=auth.uid() and (select auth.jwt()->'app_metadata'->>'role')='coach' and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=auth.uid()))
 or (status='published' and exists(select 1 from public.grit_access l where l.athlete_id=grit_blueprints.athlete_id and l.user_id=auth.uid()))
);
-- Draft writes are coach-only; publishing is performed by the validated RPC below.
create policy blueprint_draft_write on public.grit_blueprints for all to authenticated using (
 status='draft' and coach_id=auth.uid() and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=auth.uid())
) with check (
 status='draft' and coach_id=auth.uid() and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=auth.uid())
);
create policy mission_read on public.grit_blueprint_missions for select to authenticated using (
 exists(select 1 from public.grit_blueprints b where b.id=blueprint_id)
);
create policy xp_read on public.athlete_xp for select to authenticated using (
 exists(select 1 from public.grit_access l where l.athlete_id=athlete_xp.athlete_id and l.user_id=auth.uid())
 or exists(select 1 from public.grit_athletes a where a.id=athlete_xp.athlete_id and a.coach_id=auth.uid() and (select auth.jwt()->'app_metadata'->>'role')='coach')
);
create policy xp_log_read on public.xp_logs for select to authenticated using (
 exists(select 1 from public.grit_access l where l.athlete_id=xp_logs.athlete_id and l.user_id=auth.uid())
 or exists(select 1 from public.grit_athletes a where a.id=xp_logs.athlete_id and a.coach_id=auth.uid() and (select auth.jwt()->'app_metadata'->>'role')='coach')
);
-- The coach publishes their saved draft. A stable published ID retains weekly
-- completion history; every publish requires a fresh, validated coach action.
create function public.grit_publish_blueprint(target uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare d public.grit_blueprints%rowtype; result uuid; day jsonb; exercise jsonb;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'coach'
 or not exists(select 1 from public.grit_athletes a where a.id=target and a.coach_id=auth.uid()) then
  raise exception 'Coach access required';
 end if;
 select * into d from public.grit_blueprints where athlete_id=target and coach_id=auth.uid() and status='draft' for update;
 if not found then raise exception 'Save a draft before publishing';end if;
 if length(trim(d.coach_overview_note))=0 or length(trim(d.sport_focus_text))=0 or length(trim(d.longevity_plan_text))=0
 or jsonb_array_length(d.outside_3day_plan_json)<>3 then raise exception 'Complete the overview, sport focus, longevity and three days';end if;
 for day in select value from jsonb_array_elements(d.outside_3day_plan_json) loop
  if jsonb_typeof(day->'items') is distinct from 'array' or jsonb_array_length(day->'items')=0 then raise exception 'Each day needs at least one exercise';end if;
  for exercise in select value from jsonb_array_elements(day->'items') loop
   if length(trim(coalesce(exercise->>'name','')))=0 or length(trim(coalesce(exercise->>'prescription','')))=0 then raise exception 'Exercise and prescription required';end if;
  end loop;
 end loop;
 insert into public.grit_blueprints as b(athlete_id,coach_id,coach_overview_note,strengths_json,growth_priorities_json,mindset_tempo_cues,unlock_badges_json,longevity_plan_text,sport_focus_text,outside_3day_plan_json,metrics_snapshot_json,age_division,status,published_at,updated_at)
 values(d.athlete_id,d.coach_id,d.coach_overview_note,d.strengths_json,d.growth_priorities_json,d.mindset_tempo_cues,d.unlock_badges_json,d.longevity_plan_text,d.sport_focus_text,d.outside_3day_plan_json,d.metrics_snapshot_json,d.age_division,'published',now(),now())
 on conflict(athlete_id) where status='published' do update set coach_id=excluded.coach_id,coach_overview_note=excluded.coach_overview_note,strengths_json=excluded.strengths_json,growth_priorities_json=excluded.growth_priorities_json,mindset_tempo_cues=excluded.mindset_tempo_cues,unlock_badges_json=excluded.unlock_badges_json,longevity_plan_text=excluded.longevity_plan_text,sport_focus_text=excluded.sport_focus_text,outside_3day_plan_json=excluded.outside_3day_plan_json,metrics_snapshot_json=excluded.metrics_snapshot_json,age_division=excluded.age_division,published_at=now(),updated_at=now()
 returning id into result;
 return result;
end $$;
revoke all on function public.grit_publish_blueprint(uuid) from public,anon,authenticated;
grant execute on function public.grit_publish_blueprint(uuid) to authenticated;

-- A completion is linked to a real, scheduled workout and recorded once.
create table public.grit_workout_completions (
 training_id uuid primary key references public.grit_training(id) on delete cascade,
 athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 completed_at timestamptz not null default now()
);
alter table public.grit_workout_completions enable row level security;
revoke all on public.grit_workout_completions from public,anon,authenticated;
grant select on public.grit_workout_completions to authenticated;
create policy workout_completion_read on public.grit_workout_completions for select to authenticated using (
 exists(select 1 from public.grit_access l where l.athlete_id=grit_workout_completions.athlete_id and l.user_id=auth.uid())
 or exists(select 1 from public.grit_athletes a where a.id=grit_workout_completions.athlete_id and a.coach_id=auth.uid() and (select auth.jwt()->'app_metadata'->>'role')='coach')
);
create function public.grit_complete_today_workout(target uuid, workout uuid, checks jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare w public.grit_training%rowtype; added integer:=0;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'athlete'
 or not exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid() and l.role='athlete') then raise exception 'Athlete access required';end if;
 select * into w from public.grit_training where id=workout and athlete_id=target for update;
 if not found or w.scheduled_on is distinct from (now() at time zone 'America/Detroit')::date then raise exception 'Today’s assigned workout is unavailable';end if;
 if jsonb_typeof(w.exercises) is distinct from 'array' or jsonb_array_length(w.exercises)=0 or jsonb_typeof(checks) is distinct from 'array' or jsonb_array_length(checks)<>jsonb_array_length(w.exercises)
 or exists(select 1 from jsonb_array_elements(checks) c where c is distinct from 'true'::jsonb) then raise exception 'Complete each movement before finishing';end if;
 insert into public.grit_workout_completions(training_id,athlete_id) values(workout,target) on conflict do nothing;
 if found then
  insert into public.xp_logs(athlete_id,event_type,event_key,points) values(target,'workout',workout::text,100) on conflict do nothing;
  if found then insert into public.athlete_xp as x(athlete_id,total,updated_at) values(target,100,now()) on conflict(athlete_id) do update set total=x.total+100,updated_at=now();added:=100;end if;
 end if;
 return jsonb_build_object('bonus_xp',added);
end $$;
revoke all on function public.grit_complete_today_workout(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.grit_complete_today_workout(uuid,uuid,jsonb) to authenticated;

-- Only an inserted metric record can generate its test award. The existing
-- metric INSERT policy remains the authority for who may record a result.
create function public.grit_award_metric_xp() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.xp_logs(athlete_id,event_type,event_key,points) values(new.athlete_id,'metric',new.id::text,100) on conflict do nothing;
 if found then insert into public.athlete_xp as x(athlete_id,total,updated_at) values(new.athlete_id,100,now()) on conflict(athlete_id) do update set total=x.total+100,updated_at=now();end if;
 return new;
end $$;
revoke all on function public.grit_award_metric_xp() from public,anon,authenticated;
create trigger grit_metric_xp_after_insert after insert on public.grit_metrics for each row execute function public.grit_award_metric_xp();

-- A linked athlete may check off a day once. The three-day bonus is an
-- idempotent event and is awarded only once per athlete per facility week.
create function public.grit_complete_blueprint_day(target uuid, day_number integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b public.grit_blueprints%rowtype; v_week date; completed integer; added integer:=0;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'athlete'
 or not exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid() and l.role='athlete') then raise exception 'Athlete access required';end if;
 if day_number not between 1 and 3 or day_number is null then raise exception 'Choose a valid day';end if;
 select * into b from public.grit_blueprints where athlete_id=target and status='published' for update;
 if not found or jsonb_typeof(b.outside_3day_plan_json->(day_number-1)->'items') is distinct from 'array' or jsonb_array_length(b.outside_3day_plan_json->(day_number-1)->'items')=0 then raise exception 'Mission unavailable';end if;
 v_week:=(now() at time zone 'America/Detroit')::date - (extract(isodow from now() at time zone 'America/Detroit')::integer-1);
 insert into public.grit_blueprint_missions(blueprint_id,week_start,day_number) values(b.id,v_week,day_number) on conflict do nothing;
 select count(*) into completed from public.grit_blueprint_missions m where m.blueprint_id=b.id and m.week_start=v_week;
 if completed=3 then
  insert into public.xp_logs(athlete_id,event_type,event_key,points) values(target,'outside_week',v_week::text,150) on conflict do nothing;
  if found then
   insert into public.athlete_xp as x(athlete_id,total,updated_at) values(target,150,now()) on conflict(athlete_id) do update set total=x.total+150,updated_at=now();
   added:=150;
  end if;
 end if;
 return jsonb_build_object('completed',completed,'bonus_xp',added,'week_start',v_week);
end $$;
revoke all on function public.grit_complete_blueprint_day(uuid,integer) from public,anon,authenticated;
grant execute on function public.grit_complete_blueprint_day(uuid,integer) to authenticated;

create function public.grit_acknowledge_blueprint_welcome(target uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'athlete'
 or not exists(select 1 from public.grit_access l where l.athlete_id=target and l.user_id=auth.uid() and l.role='athlete') then raise exception 'Athlete access required';end if;
 update public.grit_athletes set has_seen_blueprint_welcome=true where id=target;
end $$;
revoke all on function public.grit_acknowledge_blueprint_welcome(uuid) from public,anon,authenticated;
grant execute on function public.grit_acknowledge_blueprint_welcome(uuid) to authenticated;
commit;
