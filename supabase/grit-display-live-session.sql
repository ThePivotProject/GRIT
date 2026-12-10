-- Optional transient identity for the paired GRIT gym display.
-- It contains only a public athlete display name and short session labels.
-- Existing pairing-token RLS continues to restrict anonymous reads.
begin;

alter table public.grit_display
  add column if not exists athlete_name text,
  add column if not exists session_title text,
  add column if not exists next_session text,
  add column if not exists athlete_context text,
  add column if not exists athlete_photo_url text,
  add column if not exists workout_display jsonb,
  add column if not exists score_effort smallint,
  add column if not exists score_attitude smallint,
  add column if not exists score_resilience smallint,
  add column if not exists score_max smallint,
  add column if not exists score_bonus smallint not null default 0;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'grit_display_athlete_name_length') then
    alter table public.grit_display add constraint grit_display_athlete_name_length
      check (athlete_name is null or char_length(athlete_name) <= 100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'grit_display_session_title_length') then
    alter table public.grit_display add constraint grit_display_session_title_length
      check (session_title is null or char_length(session_title) <= 160);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'grit_display_next_session_length') then
    alter table public.grit_display add constraint grit_display_next_session_length
      check (next_session is null or char_length(next_session) <= 160);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'grit_display_athlete_context_length') then
    alter table public.grit_display add constraint grit_display_athlete_context_length
      check (athlete_context is null or char_length(athlete_context) <= 120);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'grit_display_photo_url_length') then
    alter table public.grit_display add constraint grit_display_photo_url_length
      check (athlete_photo_url is null or char_length(athlete_photo_url) <= 2000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'grit_display_workout_size') then
    alter table public.grit_display add constraint grit_display_workout_size
      check (workout_display is null or (jsonb_typeof(workout_display) = 'array' and pg_column_size(workout_display) <= 8192));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'grit_display_score_values') then
    alter table public.grit_display add constraint grit_display_score_values
      check (score_max is null or (score_max between 1 and 1000 and score_effort between 0 and score_max
        and score_attitude between 0 and score_max and score_resilience between 0 and score_max));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'grit_display_score_bonus_check') then
    alter table public.grit_display add constraint grit_display_score_bonus_check
      check (score_bonus between 0 and 1000);
  end if;
end $$;

grant select (athlete_name, session_title, next_session, athlete_context, athlete_photo_url, workout_display,
  score_effort, score_attitude, score_resilience, score_max, score_bonus) on public.grit_display to anon;
grant update (athlete_name, session_title, next_session, athlete_context, athlete_photo_url, workout_display,
  score_effort, score_attitude, score_resilience, score_max, score_bonus) on public.grit_display to authenticated;

commit;
