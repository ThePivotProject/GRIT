-- Shared athlete homework. Existing grit_athletes RLS keeps reads scoped to
-- the coach and linked athlete/family accounts; private coach notes stay separate.
alter table public.grit_athletes add column if not exists homework text;
alter table public.grit_athletes drop constraint if exists grit_athletes_homework_length;
alter table public.grit_athletes add constraint grit_athletes_homework_length
  check (homework is null or char_length(homework) <= 5000);
