-- Deployed phase one access: coach-owned drafts; publication and rewards remain disabled.
begin;
grant select,insert,update,delete on public.turf_assessments to authenticated;
grant select on public.turf_corrective_plans,public.weak_link_progress,public.weak_link_training_events,public.weak_link_badges to authenticated;
create policy turf_assessment_coach_read on public.turf_assessments for select to authenticated using (
 coach_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=(select auth.uid()))
);
create policy turf_assessment_linked_read on public.turf_assessments for select to authenticated using (
 status='published' and exists(select 1 from public.grit_access l where l.athlete_id=turf_assessments.athlete_id and l.user_id=(select auth.uid()))
);
create policy turf_assessment_draft_insert on public.turf_assessments for insert to authenticated with check (
 status='draft' and published_at is null and xp_awarded=0 and badges_unlocked_json='[]'::jsonb
 and coach_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=(select auth.uid()))
 and (blueprint_id is null or exists(select 1 from public.grit_blueprints b where b.id=blueprint_id and b.athlete_id=turf_assessments.athlete_id and b.coach_id=(select auth.uid())))
 and baseline_assessment_id is null and generated_plan_id is null
);
create policy turf_assessment_draft_update on public.turf_assessments for update to authenticated using (
 status='draft' and coach_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=(select auth.uid()))
) with check (
 status='draft' and published_at is null and xp_awarded=0 and badges_unlocked_json='[]'::jsonb
 and coach_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=(select auth.uid()))
 and (blueprint_id is null or exists(select 1 from public.grit_blueprints b where b.id=blueprint_id and b.athlete_id=turf_assessments.athlete_id and b.coach_id=(select auth.uid())))
 and baseline_assessment_id is null and generated_plan_id is null
);
create policy turf_assessment_draft_delete on public.turf_assessments for delete to authenticated using (
 status='draft' and coach_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role')='coach'
 and exists(select 1 from public.grit_athletes a where a.id=athlete_id and a.coach_id=(select auth.uid()))
);
-- Other tables and private video access remain closed until their publication and
-- storage transaction design is reviewed; no client can award XP or badges.
commit;
