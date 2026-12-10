begin;

create table if not exists public.grit_athlete_personal_bests (
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  test text not null check (test in (
    'pitch_velocity','broad_jump','bat_swing_speed','hitter_velocity','home_to_first',
    'home_to_home','shuttle_5_10_5','dash_20_yard','dash_40_yard','vertical_jump'
  )),
  value numeric(8,2) not null check (value > 0),
  unit text not null check (unit in ('mph','in','s')),
  achieved_on date not null,
  recorded_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (athlete_id, test),
  constraint grit_athlete_personal_best_unit check (
    (test in ('pitch_velocity','bat_swing_speed','hitter_velocity') and unit='mph') or
    (test in ('broad_jump','vertical_jump') and unit='in') or
    (test in ('home_to_first','home_to_home','shuttle_5_10_5','dash_20_yard','dash_40_yard') and unit='s')
  )
);

create table if not exists public.grit_athlete_profile_details (
  athlete_id uuid primary key references public.grit_athletes(id) on delete cascade,
  grit_motto text not null default '' check (char_length(grit_motto) <= 180),
  future_plans text not null default '' check (char_length(future_plans) <= 1000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.grit_athlete_personal_bests enable row level security;
alter table public.grit_athlete_profile_details enable row level security;
revoke all on public.grit_athlete_personal_bests, public.grit_athlete_profile_details from public, anon, authenticated;
grant select, insert, update on public.grit_athlete_personal_bests, public.grit_athlete_profile_details to authenticated;

drop policy if exists grit_athlete_personal_bests_read on public.grit_athlete_personal_bests;
create policy grit_athlete_personal_bests_read on public.grit_athlete_personal_bests for select to authenticated
using (
  exists (select 1 from public.grit_access link where link.athlete_id=grit_athlete_personal_bests.athlete_id and link.user_id=(select auth.uid()))
  or exists (select 1 from public.grit_athletes a where a.id=grit_athlete_personal_bests.athlete_id and a.coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach')
);
drop policy if exists grit_athlete_personal_bests_write on public.grit_athlete_personal_bests;
create policy grit_athlete_personal_bests_write on public.grit_athlete_personal_bests for all to authenticated
using (
  exists (select 1 from public.grit_athletes a where a.id=grit_athlete_personal_bests.athlete_id and a.coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach')
  or ((select auth.jwt()->'app_metadata'->>'role')='athlete' and exists (
    select 1 from public.grit_access link where link.athlete_id=grit_athlete_personal_bests.athlete_id
      and link.user_id=(select auth.uid()) and link.role='athlete'))
)
with check (
  exists (select 1 from public.grit_athletes a where a.id=grit_athlete_personal_bests.athlete_id and a.coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach')
  or ((select auth.jwt()->'app_metadata'->>'role')='athlete' and exists (
    select 1 from public.grit_access link where link.athlete_id=grit_athlete_personal_bests.athlete_id
      and link.user_id=(select auth.uid()) and link.role='athlete'))
);

drop policy if exists grit_athlete_profile_details_read on public.grit_athlete_profile_details;
create policy grit_athlete_profile_details_read on public.grit_athlete_profile_details for select to authenticated
using (
  exists (select 1 from public.grit_access link where link.athlete_id=grit_athlete_profile_details.athlete_id and link.user_id=(select auth.uid()))
  or exists (select 1 from public.grit_athletes a where a.id=grit_athlete_profile_details.athlete_id and a.coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach')
);
drop policy if exists grit_athlete_profile_details_write on public.grit_athlete_profile_details;
create policy grit_athlete_profile_details_write on public.grit_athlete_profile_details for all to authenticated
using (
  exists (select 1 from public.grit_athletes a where a.id=grit_athlete_profile_details.athlete_id and a.coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach')
  or ((select auth.jwt()->'app_metadata'->>'role')='athlete' and exists (
    select 1 from public.grit_access link where link.athlete_id=grit_athlete_profile_details.athlete_id
      and link.user_id=(select auth.uid()) and link.role='athlete'))
)
with check (
  exists (select 1 from public.grit_athletes a where a.id=grit_athlete_profile_details.athlete_id and a.coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach')
  or ((select auth.jwt()->'app_metadata'->>'role')='athlete' and exists (
    select 1 from public.grit_access link where link.athlete_id=grit_athlete_profile_details.athlete_id
      and link.user_id=(select auth.uid()) and link.role='athlete'))
);

comment on table public.grit_athlete_personal_bests is 'Athlete personal bests with dated measurements; readable by linked athlete/family and their coach, editable by athlete or coach.';
comment on table public.grit_athlete_profile_details is 'Athlete future plans; readable by linked athlete/family and their coach, editable by athlete or coach.';

commit;
