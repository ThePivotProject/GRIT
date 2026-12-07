begin;

create table if not exists public.grit_program_templates (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  template_name text not null check (char_length(template_name) between 1 and 90),
  program_phase text not null check (program_phase in ('offseason','inseason','injury_prevention','sport_specific')),
  sport text not null check (char_length(sport) <= 80),
  focus text not null check (char_length(focus) <= 80),
  weeks integer not null check (weeks between 4 and 8),
  sessions_per_week integer not null check (sessions_per_week between 1 and 3),
  plan jsonb not null check (
    jsonb_typeof(plan)='array'
    and jsonb_array_length(plan)=weeks*sessions_per_week
    and jsonb_array_length(plan)<=24
  ),
  created_at timestamptz not null default now()
);

create index if not exists grit_program_templates_coach_created_idx
  on public.grit_program_templates(coach_id, created_at desc);

alter table public.grit_program_templates enable row level security;
revoke all on public.grit_program_templates from public, anon, authenticated;
grant select, insert, delete on public.grit_program_templates to authenticated;

create policy grit_program_templates_read on public.grit_program_templates
  for select to authenticated using (
    coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach'
  );

create policy grit_program_templates_insert on public.grit_program_templates
  for insert to authenticated with check (
    coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach'
  );

create policy grit_program_templates_delete on public.grit_program_templates
  for delete to authenticated using (
    coach_id=(select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'role')='coach'
  );

comment on table public.grit_program_templates is 'Private, reusable coach-owned GRIT program templates. Assigned sessions are copied to grit_training.';

commit;
