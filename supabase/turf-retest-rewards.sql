-- Called within coach publication after the athlete row has been locked.
begin;
create function grit_private.turf_award_event(target uuid,kind text,eventkey text,points integer,details jsonb) returns integer
language plpgsql security definer set search_path='' as $$
begin
 insert into public.xp_logs(athlete_id,event_type,event_key,points,details) values(target,kind,eventkey,points,details) on conflict do nothing;
 if not found then return 0;end if;
 insert into public.athlete_xp as x(athlete_id,total,updated_at) values(target,points,now()) on conflict(athlete_id) do update set total=x.total+points,updated_at=now();return points;
end $$;
revoke all on function grit_private.turf_award_event(uuid,text,text,integer,jsonb) from public,anon,authenticated;
create function grit_private.turf_award_badge(target uuid,assessment uuid,code text,pillar_name text,points integer) returns integer
language plpgsql security definer set search_path='' as $$
begin
 insert into public.weak_link_badges(athlete_id,assessment_id,badge_code,pillar) values(target,assessment,code,pillar_name) on conflict do nothing;
 if not found then return 0;end if;
 return grit_private.turf_award_event(target,'weak_badge',code,points,jsonb_build_object('assessment',assessment,'pillar',pillar_name));
end $$;
revoke all on function grit_private.turf_award_badge(uuid,uuid,text,text,integer) from public,anon,authenticated;
create function grit_private.turf_retest_rewards(current_id uuid,previous_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n public.turf_assessments%rowtype;o public.turf_assessments%rowtype;p text;delta numeric;total integer:=0;badges jsonb:='[]'::jsonb;amount integer;ns jsonb;os jsonb;nb jsonb;ob jsonb;nh jsonb;oh jsonb;nl jsonb;ol jsonb;newgap numeric;oldgap numeric;newsym numeric;oldsym numeric;strong_a boolean;old_a boolean;strong_b boolean;old_b boolean;pr boolean;
begin
 select * into n from public.turf_assessments where id=current_id and status='published';select * into o from public.turf_assessments where id=previous_id and athlete_id=n.athlete_id and status='published';
 if n.id is null or o.id is null or n.id=o.id then return jsonb_build_object('xp',0,'badges',badges);end if;
 ns:=n.test_1_shuttle_json;os:=o.test_1_shuttle_json;nb:=n.test_2_bound_json;ob:=o.test_2_bound_json;nh:=n.test_6_hip_json;oh:=o.test_6_hip_json;nl:=n.test_7_ladder_json;ol:=o.test_7_ladder_json;
 if n.rubric_json=o.rubric_json and n.scoring_version=o.scoring_version then
  for p in select value from jsonb_array_elements_text(o.priority_weak_pillars_json) loop
   if p='stability' and (nh->>'hipVariant' is distinct from oh->>'hipVariant' or nh->>'hipBVariant' is distinct from oh->>'hipBVariant') then continue;end if;
   delta:=(n.pillar_scores_json->>p)::numeric-(o.pillar_scores_json->>p)::numeric;
   if delta>=10 then total:=total+grit_private.turf_award_event(n.athlete_id,'weak_pillar_improvement',n.id::text||':'||p,150,jsonb_build_object('assessment',n.id,'pillar',p,'gain',delta));end if;
   if delta>=15 then amount:=grit_private.turf_award_badge(n.athlete_id,n.id,'weak_link_broken',p,150);total:=total+amount;if amount>0 then badges:=badges||jsonb_build_array('weak_link_broken');end if;end if;
  end loop;
 end if;
 -- Compare each side against the all-time prior best, awarding once per test.
 select exists(select 1 from (values('shuttleLeft'),('shuttleRight')) s(k) where (ns->>s.k)::numeric < (select min((a.test_1_shuttle_json->>s.k)::numeric) from public.turf_assessments a where a.athlete_id=n.athlete_id and a.status='published' and a.id<>n.id)) into pr;
 if pr then total:=total+grit_private.turf_award_event(n.athlete_id,'weak_test_pr',n.id::text||':shuttle',100,jsonb_build_object('test','5-10-5','assessment',n.id));end if;
 select exists(select 1 from (values('boundLeft'),('boundRight')) s(k) where (nb->>s.k)::numeric > (select max((a.test_2_bound_json->>s.k)::numeric) from public.turf_assessments a where a.athlete_id=n.athlete_id and a.status='published' and a.id<>n.id)) into pr;
 if pr then total:=total+grit_private.turf_award_event(n.athlete_id,'weak_test_pr',n.id::text||':bound',100,jsonb_build_object('test','clean bound','assessment',n.id));end if;
 select (nl->>'ladderTime')::numeric+(nl->>'ladderErrors')::numeric*.25 < min((a.test_7_ladder_json->>'ladderTime')::numeric+(a.test_7_ladder_json->>'ladderErrors')::numeric*.25) into pr from public.turf_assessments a where a.athlete_id=n.athlete_id and a.status='published' and a.id<>n.id;
 if pr then total:=total+grit_private.turf_award_event(n.athlete_id,'weak_test_pr',n.id::text||':ladder',100,jsonb_build_object('test','adjusted ladder','assessment',n.id));end if;
 select exists(select 1 from (values('hipLeft'),('hipRight')) s(k) where (nh->>s.k)::numeric > (select max((a.test_6_hip_json->>s.k)::numeric) from public.turf_assessments a where a.athlete_id=n.athlete_id and a.status='published' and a.id<>n.id and a.test_6_hip_json->>'hipBVariant'=nh->>'hipBVariant')) into pr;
 if pr then total:=total+grit_private.turf_award_event(n.athlete_id,'weak_test_pr',n.id::text||':hip',100,jsonb_build_object('test','hip control','assessment',n.id));end if;
 if ob->>'boundQuality' in ('valgus','hop') and nb->>'boundQuality'='clean' then amount:=grit_private.turf_award_badge(n.athlete_id,n.id,'locked_in_stick',null,75);total:=total+amount;if amount>0 then badges:=badges||jsonb_build_array('locked_in_stick');end if;end if;
 if (nl->>'ladderErrors')::numeric=0 and nl->>'ladderPosture'='clean' then amount:=grit_private.turf_award_badge(n.athlete_id,n.id,'clean_feet_mastered',null,75);total:=total+amount;if amount>0 then badges:=badges||jsonb_build_array('clean_feet_mastered');end if;end if;
 strong_a:=case when nh->>'hipVariant'='flexor' then nh->>'hipALeft'='strong' and nh->>'hipARight'='strong' else nh->>'hipA'='strong' end;
 old_a:=case when oh->>'hipVariant'='flexor' then oh->>'hipALeft'='strong' and oh->>'hipARight'='strong' else oh->>'hipA'='strong' end;
 strong_b:=(nh->>'hipLeft')::numeric>=4 and (nh->>'hipRight')::numeric>=4;old_b:=(oh->>'hipLeft')::numeric>=4 and (oh->>'hipRight')::numeric>=4;
 if nh->>'hipVariant'=oh->>'hipVariant' and nh->>'hipBVariant'=oh->>'hipBVariant' and strong_a and strong_b and not(old_a and old_b) then amount:=grit_private.turf_award_badge(n.athlete_id,n.id,'hip_command_earned',null,75);total:=total+amount;if amount>0 then badges:=badges||jsonb_build_array('hip_command_earned');end if;end if;
 newgap:=abs((ns->>'shuttleLeft')::numeric-(ns->>'shuttleRight')::numeric);oldgap:=abs((os->>'shuttleLeft')::numeric-(os->>'shuttleRight')::numeric);
 newsym:=100*least((n.test_3_hop_json->>'hopLeft')::numeric,(n.test_3_hop_json->>'hopRight')::numeric)/greatest((n.test_3_hop_json->>'hopLeft')::numeric,(n.test_3_hop_json->>'hopRight')::numeric);
 oldsym:=100*least((o.test_3_hop_json->>'hopLeft')::numeric,(o.test_3_hop_json->>'hopRight')::numeric)/greatest((o.test_3_hop_json->>'hopLeft')::numeric,(o.test_3_hop_json->>'hopRight')::numeric);
 if (oldgap>.18 and newgap<.15) or (oldsym<90 and newsym>=92) then amount:=grit_private.turf_award_badge(n.athlete_id,n.id,'symmetry_unlocked',null,75);total:=total+amount;if amount>0 then badges:=badges||jsonb_build_array('symmetry_unlocked');end if;end if;
 update public.turf_assessments set xp_awarded=total,badges_unlocked_json=badges where id=n.id;
 return jsonb_build_object('xp',total,'badges',badges);
end $$;
revoke all on function grit_private.turf_retest_rewards(uuid,uuid) from public,anon,authenticated;
commit;
