begin;

alter table public.grit_session_reflections
  add column if not exists homework_choice text,
  add column if not exists homework_agreed boolean not null default false,
  add column if not exists homework_agreed_at timestamptz,
  add column if not exists self_effort smallint,
  add column if not exists self_resilience smallint,
  add column if not exists self_willingness smallint,
  add column if not exists coach_feedback text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_homework_choice_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_homework_choice_check
      check (homework_choice is null or homework_choice in ('Have fun','Get better','Be gritty'));
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_self_effort_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_self_effort_check
      check (self_effort is null or self_effort between 1 and 5);
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_self_resilience_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_self_resilience_check
      check (self_resilience is null or self_resilience between 1 and 5);
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_self_willingness_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_self_willingness_check
      check (self_willingness is null or self_willingness between 1 and 5);
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_session_reflections_coach_feedback_check') then
    alter table public.grit_session_reflections add constraint grit_session_reflections_coach_feedback_check
      check (coach_feedback is null or char_length(coach_feedback) <= 800);
  end if;
end $$;

comment on column public.grit_session_reflections.homework_choice is
  'The homework effort tier the athlete selected and agreed to at session closeout.';
comment on column public.grit_session_reflections.self_effort is
  'Athlete self-rating of effort for this session, from 1 to 5.';
comment on column public.grit_session_reflections.self_resilience is
  'Athlete self-rating of resilience for this session, from 1 to 5.';
comment on column public.grit_session_reflections.self_willingness is
  'Athlete self-rating of willingness for this session, from 1 to 5.';

commit;
