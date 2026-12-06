-- Optional transient identity for the paired GRIT gym display.
-- It contains only a public athlete display name and short session labels.
-- Existing pairing-token RLS continues to restrict anonymous reads.
begin;

alter table public.grit_display
  add column if not exists athlete_name text,
  add column if not exists session_title text,
  add column if not exists next_session text;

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
end $$;

grant select (athlete_name, session_title, next_session) on public.grit_display to anon;
grant update (athlete_name, session_title, next_session) on public.grit_display to authenticated;

commit;
