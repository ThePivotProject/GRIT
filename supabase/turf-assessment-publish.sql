-- Coach-reviewed publication; score calculations are repeated on the server.
begin;
create schema if not exists grit_private;
revoke all on schema grit_private from public,anon,authenticated;
create or replace function grit_private.turf_scores(t jsonb,r jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare a numeric; fast numeric; slow numeric; gaplimit numeric; sl numeric; sr numeric; bl numeric; br numeric; hl numeric; hr numeric; lt numeric; err numeric; react numeric; flow numeric; hleft numeric; hright numeric; hipa numeric; hipb numeric; stick numeric; posture numeric; hs numeric; bs numeric; gapscore numeric; ladder numeric; agility numeric; stability numeric; rhythm numeric; sym numeric; priorities jsonb;
begin
 a:=(r->>'reactiveTarget')::numeric;fast:=(r->>'ladderFastSeconds')::numeric;slow:=(r->>'ladderSlowSeconds')::numeric;gaplimit:=(r->>'shuttleGapLimit')::numeric;
 sl:=(t->>'shuttleLeft')::numeric;sr:=(t->>'shuttleRight')::numeric;bl:=(t->>'boundLeft')::numeric;br:=(t->>'boundRight')::numeric;hl:=(t->>'hopLeft')::numeric;hr:=(t->>'hopRight')::numeric;lt:=(t->>'ladderTime')::numeric;err:=(t->>'ladderErrors')::numeric;react:=(t->>'reactiveTouches')::numeric;flow:=(t->>'flowRating')::numeric;hleft:=(t->>'hipLeft')::numeric;hright:=(t->>'hipRight')::numeric;
 if exists(select 1 from unnest(array[a,fast,slow,gaplimit,sl,sr,bl,br,hl,hr,lt,err,react,flow,hleft,hright]) v where v::text in ('NaN','Infinity','-Infinity') or abs(v)>10000)
 or a is null or fast is null or slow is null or gaplimit is null or least(a,fast,gaplimit)<=0 or slow<=fast
 or sl is null or sr is null or bl is null or br is null or hl is null or hr is null or lt is null or least(sl,sr,bl,br,hl,hr,lt)<=0
 or err is null or err<0 or err<>trunc(err) or react is null or react<0 or react<>trunc(react)
 or flow is null or flow not between 1 and 5 or flow<>trunc(flow) or hleft is null or hright is null or hleft not between 1 and 5 or hright not between 1 and 5 or hleft<>trunc(hleft) or hright<>trunc(hright)
 or nullif(t->>'burstTime','') is null or (t->>'burstTime')::numeric<=0 or (t->>'burstTime')::numeric>10000 or (t->>'burstTime')::numeric::text in ('NaN','Infinity','-Infinity')
 or coalesce(t->>'reactivePosture','') not in ('low','upright') or coalesce(t->>'shinAngle','') not in ('drive','upright') then raise exception 'Complete all seven tests and scoring anchors with valid values';end if;
 stick:=case t->>'boundQuality' when 'clean' then 100 when 'valgus' then 35 when 'hop' then 40 end;
 posture:=case t->>'ladderPosture' when 'clean' then 100 when 'transition' then 50 when 'heavy' then 35 end;
 if t->>'hipVariant'='switches' then hipa:=case t->>'hipA' when 'strong' then 100 when 'slight' then 65 when 'restricted' then 30 end;
 elsif t->>'hipVariant'='flexor' then
  hipa:=round(((case t->>'hipALeft' when 'strong' then 100 when 'slight' then 65 when 'restricted' then 30 end)+(case t->>'hipARight' when 'strong' then 100 when 'slight' then 65 when 'restricted' then 30 end))/2.0);
 end if;
 if stick is null or posture is null or hipa is null or coalesce(t->>'hipBVariant','') not in ('airplane','gate') then raise exception 'Complete the movement quality observations and hip variants';end if;
 hipb:=(hleft+hright)*10;hs:=100*least(hl,hr)/greatest(hl,hr);bs:=100*least(bl,br)/greatest(bl,br);
 gapscore:=greatest(0,least(100,100-abs(sl-sr)/gaplimit*100));ladder:=greatest(0,least(100,(slow-(lt+err*0.25))/(slow-fast)*100));
 agility:=round((greatest(0,least(100,react/a*100))+ladder)/2);stability:=round((bs+stick+hipa+hipb)/4);rhythm:=round((hs+flow*20+posture)/3);sym:=round((gapscore+hs)/2);
 select jsonb_agg(k order by val,k collate "C") into priorities from (select * from (values('agility',agility),('stability',stability),('flow',rhythm),('symmetry',sym)) v(k,val) order by val,k collate "C" limit 2) p;
 return jsonb_build_object('scores',jsonb_build_object('agility',agility,'stability',stability,'flow',rhythm,'symmetry',sym),'priorities',priorities);
exception when invalid_text_representation or numeric_value_out_of_range or division_by_zero then raise exception 'Complete all seven tests and scoring anchors with valid values';
end $$;
revoke all on function grit_private.turf_scores(jsonb,jsonb) from public,anon,authenticated;
create policy turf_plan_read on public.turf_corrective_plans for select to authenticated using (
 (coach_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role')='coach' and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=(select auth.uid())))
 or (status='published' and exists(select 1 from public.grit_access l where l.athlete_id=turf_corrective_plans.athlete_id and l.user_id=(select auth.uid())))
);
create policy weak_link_progress_read on public.weak_link_progress for select to authenticated using (
 exists(select 1 from public.grit_access l where l.athlete_id=weak_link_progress.athlete_id and l.user_id=(select auth.uid()))
 or exists(select 1 from public.grit_athletes a where a.id=weak_link_progress.athlete_id and a.coach_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role')='coach')
);
create policy weak_link_badge_read on public.weak_link_badges for select to authenticated using (
 exists(select 1 from public.grit_access l where l.athlete_id=weak_link_badges.athlete_id and l.user_id=(select auth.uid()))
 or exists(select 1 from public.grit_athletes a where a.id=weak_link_badges.athlete_id and a.coach_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role')='coach')
);
create function public.grit_publish_turf_assessment(target uuid,plan jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d public.turf_assessments%rowtype; b public.grit_blueprints%rowtype; old public.turf_assessments%rowtype; raw jsonb; calculated jsonb; ptype text; minutes integer; days jsonb; day jsonb; item jsonb; pid uuid; formatted jsonb; rewards jsonb;
begin
 if auth.uid() is null or (auth.jwt()->'app_metadata'->>'role') is distinct from 'coach' then raise exception 'Coach access required';end if;
 select * into d from public.turf_assessments where id=target and status='draft' and coach_id=auth.uid() for update;
 if not found or not exists(select 1 from public.grit_athletes a where a.id=d.athlete_id and a.coach_id=auth.uid()) then raise exception 'Coach assessment draft required';end if;
 perform 1 from public.grit_athletes where id=d.athlete_id for update;
 select * into b from public.grit_blueprints where athlete_id=d.athlete_id and status='published' for update;
 if not found then raise exception 'Publish an athlete Blueprint before publishing an assessment';end if;
 if d.scoring_version is distinct from 'provisional-v1' then raise exception 'Unsupported scoring version';end if;
 if length(trim(d.diagnostic_overview_text))=0 or length(d.diagnostic_overview_text)>4000 then raise exception 'Enter and review the diagnostic overview';end if;
 raw:=d.test_1_shuttle_json||d.test_2_bound_json||d.test_3_hop_json||d.test_4_reactive_json||d.test_5_burst_json||d.test_6_hip_json||d.test_7_ladder_json;
 calculated:=grit_private.turf_scores(raw,d.rubric_json);
 ptype:=plan->>'type';minutes:=(plan->>'minutes')::integer;days:=plan->'days';
 if ptype not in ('single','outside_3day') or minutes not in (30,45,60) or jsonb_typeof(days) is distinct from 'array' or jsonb_array_length(days)<>(case when ptype='single' then 1 else 3 end) then raise exception 'Choose and review a complete corrective plan';end if;
 for day in select value from jsonb_array_elements(days) loop
  if jsonb_typeof(day->'items') is distinct from 'array' or jsonb_array_length(day->'items')<1 or jsonb_array_length(day->'items')>20 then raise exception 'Every day needs reviewed movements';end if;
  for item in select value from jsonb_array_elements(day->'items') loop
   if length(trim(coalesce(item->>'name','')))=0 or length(item->>'name')>200 or length(trim(coalesce(item->>'prescription','')))=0 or length(item->>'prescription')>300 or not coalesce((calculated->'priorities') ? (item->>'pillar'),false) then raise exception 'Review each movement, prescription and growth pillar';end if;
  end loop;
 end loop;
 select * into old from public.turf_assessments where athlete_id=d.athlete_id and status='published' order by published_at desc,id desc limit 1;
 insert into public.turf_corrective_plans(athlete_id,assessment_id,coach_id,plan_type,duration_minutes,plan_json,status) values(d.athlete_id,d.id,auth.uid(),ptype,minutes,plan,'published') returning id into pid;
 update public.turf_assessments set status='published',published_at=now(),updated_at=now(),baseline_assessment_id=old.id,blueprint_id=b.id,generated_plan_id=pid,pillar_scores_json=calculated->'scores',priority_weak_pillars_json=calculated->'priorities' where id=d.id;
 update public.grit_blueprints set latest_turf_assessment_id=d.id,updated_at=now() where id=b.id;
 if ptype='outside_3day' then
  select jsonb_agg(jsonb_build_object('minutes',minutes,'items',v->'items','target_pillars',calculated->'priorities') order by ord) into formatted from jsonb_array_elements(days) with ordinality x(v,ord);
  update public.grit_blueprints set outside_3day_plan_json=formatted,updated_at=now() where id=b.id;
 end if;
 insert into public.weak_link_progress as w(athlete_id,pillar,sessions_since_retest,last_retest_id,updated_at)
 select d.athlete_id,p.value,0,d.id,now() from jsonb_array_elements_text(calculated->'priorities') p
 on conflict(athlete_id,pillar) do update set sessions_since_retest=0,last_retest_id=excluded.last_retest_id,updated_at=now();
 rewards:=grit_private.turf_retest_rewards(d.id,old.id);
 return jsonb_build_object('assessment_id',d.id,'plan_id',pid,'scores',calculated->'scores','priorities',calculated->'priorities','xp_awarded',coalesce((rewards->>'xp')::integer,0),'badges',coalesce(rewards->'badges','[]'::jsonb));
end $$;
revoke all on function public.grit_publish_turf_assessment(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.grit_publish_turf_assessment(uuid,jsonb) to authenticated;
commit;
