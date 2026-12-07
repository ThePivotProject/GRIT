begin;

-- New coach assignments use two outlines. Keep existing three-outline records readable.
alter table public.grit_homework_assignments
  drop constraint if exists grit_homework_assignments_options_check;
alter table public.grit_homework_assignments
  add constraint grit_homework_assignments_options_check
  check (
    jsonb_typeof(options)='array'
    and jsonb_array_length(options) in (2,3)
    and pg_column_size(options)<=32768
  );

comment on constraint grit_homework_assignments_options_check on public.grit_homework_assignments
  is 'New homework uses two workout outlines; legacy three-outline records remain intact.';

commit;
