begin;

create table if not exists public.grit_athlete_progress_notes (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  note_date date not null,
  body text not null check (length(btrim(body)) between 1 and 16000),
  source_document_id text not null check (length(source_document_id) between 1 and 200),
  source_title text not null check (length(source_title) between 1 and 200),
  body_hash text generated always as (md5(body)) stored,
  created_at timestamptz not null default now(),
  unique (athlete_id, source_document_id, note_date, body_hash)
);

create index if not exists grit_athlete_progress_notes_recent
  on public.grit_athlete_progress_notes (athlete_id, note_date desc, created_at desc);

alter table public.grit_athlete_progress_notes enable row level security;
revoke all on public.grit_athlete_progress_notes from public, anon, authenticated;
grant select, insert, update, delete on public.grit_athlete_progress_notes to authenticated;

drop policy if exists grit_athlete_progress_notes_read on public.grit_athlete_progress_notes;
create policy grit_athlete_progress_notes_read on public.grit_athlete_progress_notes for select to authenticated
  using (
    ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
      select 1 from public.grit_athletes athlete
      where athlete.id = grit_athlete_progress_notes.athlete_id and athlete.coach_id = (select auth.uid())
    ))
    or exists (
      select 1 from public.grit_access link
      where link.athlete_id = grit_athlete_progress_notes.athlete_id
        and link.user_id = (select auth.uid()) and link.role = 'athlete'
    )
  );

drop policy if exists grit_athlete_progress_notes_coach_write on public.grit_athlete_progress_notes;
create policy grit_athlete_progress_notes_coach_write on public.grit_athlete_progress_notes for all to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
    select 1 from public.grit_athletes athlete
    where athlete.id = grit_athlete_progress_notes.athlete_id and athlete.coach_id = (select auth.uid())
  ))
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
    select 1 from public.grit_athletes athlete
    where athlete.id = grit_athlete_progress_notes.athlete_id and athlete.coach_id = (select auth.uid())
  ));

comment on table public.grit_athlete_progress_notes is
  'Dated GRIT progress notes visible to the athlete and their coach; family accounts are excluded.';

commit;
