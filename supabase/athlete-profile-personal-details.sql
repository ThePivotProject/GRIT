begin;

alter table public.grit_athlete_profile_details
  add column if not exists grit_motto text not null default '' check (char_length(grit_motto) <= 180),
  add column if not exists walk_up_song text not null default '' check (char_length(walk_up_song) <= 140),
  add column if not exists favorite_movie text not null default '' check (char_length(favorite_movie) <= 120),
  add column if not exists favorite_artist text not null default '' check (char_length(favorite_artist) <= 120),
  add column if not exists funniest_recent_moment text not null default '' check (char_length(funniest_recent_moment) <= 280),
  add column if not exists funniest_grit_athlete text not null default '' check (char_length(funniest_grit_athlete) <= 100),
  add column if not exists grit_instructor_to_watch text not null default '' check (char_length(grit_instructor_to_watch) <= 100);

comment on table public.grit_athlete_profile_details is
  'Athlete motto, future plans and optional personal profile details; readable by linked athlete/family and their coach, editable by athlete or coach.';

commit;
