-- Limit assignment-content edits to the coach while preserving athlete response updates.
begin;
create or replace function public.guard_grit_homework_assignment_edit()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if (select auth.jwt()->'app_metadata'->>'role') is distinct from 'coach' and (
    new.id is distinct from old.id
    or new.athlete_id is distinct from old.athlete_id
    or new.due_on is distinct from old.due_on
    or new.options is distinct from old.options
    or new.assigned_at is distinct from old.assigned_at
    or new.session_reflection_id is distinct from old.session_reflection_id
    or new.homework_agreed is distinct from old.homework_agreed
    or new.homework_agreed_at is distinct from old.homework_agreed_at
    or new.homework_photo_path is distinct from old.homework_photo_path
  ) then
    raise exception 'Only the athlete’s coach can change assigned homework.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_grit_homework_assignment_edit() from public, anon, authenticated;
drop trigger if exists guard_grit_homework_assignment_edit on public.grit_homework_assignments;
create trigger guard_grit_homework_assignment_edit
before update on public.grit_homework_assignments
for each row execute function public.guard_grit_homework_assignment_edit();
grant update (due_on, options, assigned_at, selected_option, study_exercise, study_response, favorite_movement, athlete_ideas, submitted_at, homework_agreed, homework_agreed_at, homework_photo_path)
  on public.grit_homework_assignments to authenticated;
commit;
