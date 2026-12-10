alter table public.grit_athlete_profile_details
  add column if not exists grit_motto text not null default ''
  check (char_length(grit_motto) <= 180);

comment on column public.grit_athlete_profile_details.grit_motto is
  'Athlete-authored personal motto shown on the athlete profile; edits are restricted by the existing athlete profile details RLS policy.';
