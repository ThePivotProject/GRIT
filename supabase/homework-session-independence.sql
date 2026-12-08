begin;

-- Keep session homework in its own athlete-facing record. A session closeout
-- can link to that record without embedding its assignment fields in reflections.
alter table public.grit_homework_assignments
  add column if not exists session_reflection_id uuid unique
    references public.grit_session_reflections(id) on delete set null,
  add column if not exists homework_agreed boolean not null default false,
  add column if not exists homework_agreed_at timestamptz,
  add column if not exists homework_photo_path text
    check (homework_photo_path is null or homework_photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$');

comment on column public.grit_homework_assignments.session_reflection_id is
  'Optional reference to the session closeout that assigned this independent homework record.';
comment on column public.grit_homework_assignments.homework_agreed is
  'The athlete agreed to the selected homework option during session closeout.';
comment on column public.grit_homework_assignments.homework_photo_path is
  'Optional, athlete-approved homework commitment photo stored in the private session photo bucket.';
comment on table public.grit_session_reflections is
  'Coach-recorded session opening and closeout prompts, athlete ratings and coach feedback. Homework assignments are stored separately in grit_homework_assignments.';

commit;
