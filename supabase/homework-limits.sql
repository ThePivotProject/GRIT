-- Expands athlete study responses and adds the athlete's next-week preferences.
begin;

alter table public.grit_homework_assignments
  drop constraint if exists grit_homework_assignments_study_response_check;
alter table public.grit_homework_assignments
  add constraint grit_homework_assignments_study_response_check
  check (study_response is null or char_length(study_response) <= 12000);

alter table public.grit_homework_assignments
  add column if not exists favorite_movement text
    check (favorite_movement is null or char_length(favorite_movement) <= 140),
  add column if not exists athlete_ideas text
    check (athlete_ideas is null or char_length(athlete_ideas) <= 2000);

grant update (favorite_movement, athlete_ideas)
  on public.grit_homework_assignments to authenticated;

alter table public.grit_athletes drop constraint if exists grit_athletes_homework_length;
alter table public.grit_athletes add constraint grit_athletes_homework_length
  check (homework is null or char_length(homework) <= 5000);

commit;
