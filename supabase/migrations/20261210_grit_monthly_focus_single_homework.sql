begin;

alter table public.grit_athletes
  add column if not exists grit_monthly_focus_movement text
  check (grit_monthly_focus_movement is null or char_length(grit_monthly_focus_movement) <= 180);

alter table public.grit_homework_assignments
  drop constraint if exists grit_homework_assignments_options_check;

alter table public.grit_homework_assignments
  add constraint grit_homework_assignments_options_check
  check (
    jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) in (1, 2, 3)
    and pg_column_size(options) <= 32768
  );

comment on column public.grit_athletes.grit_monthly_focus_movement is
  'Coach-set monthly focus lift or movement, used for session-to-session progress tracking.';

comment on constraint grit_homework_assignments_options_check on public.grit_homework_assignments is
  'Homework may be one coach-dictated assignment; legacy two- and three-option assignments remain readable.';

commit;
