-- Deployed phase one: coach-owned drafts only; XP and publication remain disabled.
-- Existing athlete_xp and xp_logs remain the authoritative XP ledger.
begin;
create table if not exists public.turf_assessments (
 id uuid primary key default gen_random_uuid(),
 athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 coach_id uuid not null references auth.users(id),
 blueprint_id uuid references public.grit_blueprints(id) on delete set null,
 baseline_assessment_id uuid references public.turf_assessments(id) on delete set null,
 age_at_assessment integer check (age_at_assessment between 1 and 120),
 assessed_at timestamptz not null default now(),
 test_1_shuttle_json jsonb not null default '{}'::jsonb,
 test_2_bound_json jsonb not null default '{}'::jsonb,
 test_3_hop_json jsonb not null default '{}'::jsonb,
 test_4_reactive_json jsonb not null default '{}'::jsonb,
 test_5_burst_json jsonb not null default '{}'::jsonb,
 test_6_hip_json jsonb not null default '{}'::jsonb,
 test_7_ladder_json jsonb not null default '{}'::jsonb,
 rubric_json jsonb not null default '{}'::jsonb,
 scoring_version text not null default 'provisional-v1',
 pillar_scores_json jsonb not null default '{}'::jsonb,
 priority_weak_pillars_json jsonb not null default '[]'::jsonb,
 diagnostic_overview_text text not null default '',
 test_videos_json jsonb not null default '{}'::jsonb,
 xp_awarded integer not null default 0 check (xp_awarded >= 0),
 badges_unlocked_json jsonb not null default '[]'::jsonb,
 status text not null default 'draft' check(status in ('draft','published')),
 published_at timestamptz,
 updated_at timestamptz not null default now()
);
create table if not exists public.turf_corrective_plans (
 id uuid primary key default gen_random_uuid(),
 athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 assessment_id uuid not null references public.turf_assessments(id) on delete cascade,
 coach_id uuid not null references auth.users(id),
 plan_type text not null check(plan_type in ('single','outside_3day')),
 duration_minutes integer not null check(duration_minutes in (30,45,60)),
 plan_json jsonb not null default '{}'::jsonb,
 status text not null default 'draft' check(status in ('draft','published')),
 created_at timestamptz not null default now()
);
alter table public.turf_assessments add column if not exists generated_plan_id uuid references public.turf_corrective_plans(id) on delete set null;
alter table public.grit_blueprints add column if not exists latest_turf_assessment_id uuid references public.turf_assessments(id) on delete set null;
create table if not exists public.weak_link_progress (
 athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 pillar text not null check(pillar in ('agility','stability','flow','symmetry')),
 sessions_since_retest integer not null default 0 check(sessions_since_retest between 0 and 6),
 last_retest_id uuid references public.turf_assessments(id) on delete set null,
 updated_at timestamptz not null default now(), primary key(athlete_id,pillar)
);
create table if not exists public.weak_link_training_events (
 id uuid primary key default gen_random_uuid(), athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 assessment_id uuid not null references public.turf_assessments(id),
 source_type text not null check(source_type in ('workout','outside_mission')),
 source_key text not null, targeted_pillars jsonb not null default '[]'::jsonb,
 xp_awarded integer not null check(xp_awarded>=0), completed_at timestamptz not null default now(),
 unique(athlete_id,source_type,source_key)
);
create table if not exists public.weak_link_badges (
 id uuid primary key default gen_random_uuid(), athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
 assessment_id uuid not null references public.turf_assessments(id),
 badge_code text not null check(badge_code in ('weak_link_broken','locked_in_stick','clean_feet_mastered','hip_command_earned','symmetry_unlocked')),
 pillar text, awarded_at timestamptz not null default now(), unique(athlete_id,badge_code)
);
-- Lock down all access until reviewed RLS policies and server-side transaction RPCs are added.
alter table public.turf_assessments enable row level security;
alter table public.turf_corrective_plans enable row level security;
alter table public.weak_link_progress enable row level security;
alter table public.weak_link_training_events enable row level security;
alter table public.weak_link_badges enable row level security;
revoke all on public.turf_assessments, public.turf_corrective_plans, public.weak_link_progress, public.weak_link_training_events, public.weak_link_badges from anon, authenticated;
commit;
