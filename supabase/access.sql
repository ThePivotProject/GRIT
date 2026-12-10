begin;

-- Coach privileges are assigned by a Supabase administrator through app_metadata.
-- Existing athlete and family links are provisioned by an administrator.
revoke all on public.grit_athletes, public.grit_access, public.grit_training,
  public.grit_metrics, public.grit_coach_notes from public, anon, authenticated;
grant select, insert, update on public.grit_athletes to authenticated;
grant select on public.grit_access to authenticated;
grant select, insert, update, delete on public.grit_training to authenticated;
grant select, insert on public.grit_metrics, public.grit_coach_notes to authenticated;

create policy grit_link_self on public.grit_access for select to authenticated
  using (user_id = (select auth.uid()));

create policy grit_profile_read on public.grit_athletes for select to authenticated
  using (
    (coach_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role') = 'coach')
    or exists (select 1 from public.grit_access where athlete_id = grit_athletes.id)
  );
create policy grit_profile_create on public.grit_athletes for insert to authenticated
  with check (coach_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role') = 'coach');
create policy grit_profile_edit on public.grit_athletes for update to authenticated
  using (coach_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role') = 'coach')
  with check (coach_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role') = 'coach');

create policy grit_training_read on public.grit_training for select to authenticated
  using (
    exists (select 1 from public.grit_access as link
      where link.athlete_id = grit_training.athlete_id and link.user_id = (select auth.uid()))
    or ((select auth.jwt()->'app_metadata'->>'role') = 'coach'
      and exists (select 1 from public.grit_athletes as athlete
        where athlete.id = grit_training.athlete_id and athlete.coach_id = (select auth.uid())))
  );
create policy grit_training_write on public.grit_training for all to authenticated
  using (exists (select 1 from public.grit_athletes where id = athlete_id and coach_id = (select auth.uid()))
    and (select auth.jwt()->'app_metadata'->>'role') = 'coach')
  with check (exists (select 1 from public.grit_athletes where id = athlete_id and coach_id = (select auth.uid()))
    and (select auth.jwt()->'app_metadata'->>'role') = 'coach');

create policy grit_metric_read on public.grit_metrics for select to authenticated
  using (
    exists (select 1 from public.grit_access as link
      where link.athlete_id = grit_metrics.athlete_id and link.user_id = (select auth.uid()))
    or ((select auth.jwt()->'app_metadata'->>'role') = 'coach'
      and exists (select 1 from public.grit_athletes as athlete
        where athlete.id = grit_metrics.athlete_id and athlete.coach_id = (select auth.uid())))
  );
create policy grit_metric_create on public.grit_metrics for insert to authenticated
  with check (exists (select 1 from public.grit_athletes where id = athlete_id and coach_id = (select auth.uid()))
    and (select auth.jwt()->'app_metadata'->>'role') = 'coach');

create policy grit_notes_read on public.grit_coach_notes for select to authenticated
  using (exists (select 1 from public.grit_athletes where id = athlete_id and coach_id = (select auth.uid()))
    and (select auth.jwt()->'app_metadata'->>'role') = 'coach');
create policy grit_notes_create on public.grit_coach_notes for insert to authenticated
  with check (exists (select 1 from public.grit_athletes where id = athlete_id and coach_id = (select auth.uid()))
    and (select auth.jwt()->'app_metadata'->>'role') = 'coach');

create table public.grit_session_logs (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  logged_at timestamptz not null default now(),
  scale_max smallint not null check (scale_max between 1 and 1000),
  scale_start smallint not null check (scale_start between 0 and scale_max),
  scale_step smallint not null check (scale_step between 1 and scale_max),
  effort smallint not null check (effort between 0 and scale_max),
  attitude smallint not null check (attitude between 0 and scale_max),
  resilience smallint not null check (resilience between 0 and scale_max)
);
alter table public.grit_session_logs enable row level security;
revoke all on public.grit_session_logs from public, anon, authenticated;
grant select, insert on public.grit_session_logs to authenticated;
create policy grit_session_read on public.grit_session_logs for select to authenticated
  using (
    exists (select 1 from public.grit_access as link
      where link.athlete_id = grit_session_logs.athlete_id and link.user_id = (select auth.uid()))
    or ((select auth.jwt()->'app_metadata'->>'role') = 'coach'
      and exists (select 1 from public.grit_athletes as athlete
        where athlete.id = grit_session_logs.athlete_id and athlete.coach_id = (select auth.uid())))
  );
create policy grit_session_create on public.grit_session_logs for insert to authenticated
  with check (exists (select 1 from public.grit_athletes where id = athlete_id and coach_id = (select auth.uid()))
    and (select auth.jwt()->'app_metadata'->>'role') = 'coach');

alter table public.grit_coach_notes
  add column session_id uuid unique references public.grit_session_logs(id) on delete cascade;

create function public.grit_save_score(
  record_id uuid, athlete uuid, maximum smallint, starting smallint, increment_by smallint,
  effort_score smallint, attitude_score smallint, resilience_score smallint, private_note text
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if char_length(private_note) > 4000 then
    raise exception 'Coach note is too long';
  end if;
  insert into public.grit_session_logs (id, athlete_id, scale_max, scale_start, scale_step, effort, attitude, resilience)
    values (record_id, athlete, maximum, starting, increment_by, effort_score, attitude_score, resilience_score)
    on conflict (id) do nothing;
  if found and char_length(trim(private_note)) > 0 then
    insert into public.grit_coach_notes (athlete_id, session_id, body)
      values (athlete, record_id, private_note);
  end if;
end;
$$;
revoke all on function public.grit_save_score(uuid,uuid,smallint,smallint,smallint,smallint,smallint,smallint,text) from public, anon, authenticated;
grant execute on function public.grit_save_score(uuid,uuid,smallint,smallint,smallint,smallint,smallint,smallint,text) to authenticated;

-- The television receives only timer state and preset, non-identifying encouragement.
create table public.grit_display (
  token uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '8 hours'),
  phase text not null default 'rest' check (phase in ('rest','work')),
  feedback text not null default 'none' check (feedback in ('none','effort','focus','resilience')),
  ends_at timestamptz,
  seconds integer not null default 45 check (seconds between 0 and 600),
  athlete_name text check (char_length(athlete_name) <= 100),
  session_title text check (char_length(session_title) <= 160),
  next_session text check (char_length(next_session) <= 160),
  athlete_context text check (char_length(athlete_context) <= 120),
  athlete_photo_url text check (char_length(athlete_photo_url) <= 2000),
  workout_display jsonb check (workout_display is null or (jsonb_typeof(workout_display) = 'array' and pg_column_size(workout_display) <= 8192)),
  score_effort smallint,
  score_attitude smallint,
  score_resilience smallint,
  score_max smallint,
  score_bonus smallint not null default 0 check (score_bonus between 0 and 1000),
  check (score_max is null or (score_max between 1 and 1000 and score_effort between 0 and score_max
    and score_attitude between 0 and score_max and score_resilience between 0 and score_max))
);
alter table public.grit_display enable row level security;
revoke all on public.grit_display from public, anon, authenticated;
grant select (phase, feedback, ends_at, seconds, athlete_name, session_title, next_session, athlete_context, athlete_photo_url,
  workout_display, score_effort, score_attitude, score_resilience, score_max, score_bonus) on public.grit_display to anon;
grant select, insert, delete on public.grit_display to authenticated;
grant update (phase, feedback, ends_at, seconds, athlete_name, session_title, next_session, athlete_context, athlete_photo_url,
  workout_display, score_effort, score_attitude, score_resilience, score_max, score_bonus) on public.grit_display to authenticated;
create policy grit_display_pair on public.grit_display for select to anon
  using (expires_at > now() and
    (current_setting('request.headers', true)::jsonb->>'x-client-info') = 'grit-display/' || token::text);
create policy grit_display_manage on public.grit_display for all to authenticated
  using (coach_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role') = 'coach')
  with check (coach_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'role') = 'coach'
    and expires_at <= now() + interval '8 hours');

create index grit_athletes_coach_idx on public.grit_athletes(coach_id);
create index grit_training_athlete_date_idx on public.grit_training(athlete_id, scheduled_on);
create index grit_metrics_athlete_idx on public.grit_metrics(athlete_id);
create index grit_notes_athlete_idx on public.grit_coach_notes(athlete_id);
create index grit_access_user_idx on public.grit_access(user_id);
create index grit_session_athlete_idx on public.grit_session_logs(athlete_id, logged_at desc);
create index grit_display_coach_idx on public.grit_display(coach_id);

commit;
