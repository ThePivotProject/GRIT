begin;

create table public.grit_training_documents (
  athlete_id uuid primary key references public.grit_athletes(id) on delete cascade,
  document_url text not null check (document_url ~ '^https://docs[.]google[.]com/document/d/[A-Za-z0-9_-]+/edit$'),
  visible_to_linked boolean not null default false
);

alter table public.grit_training_documents enable row level security;
revoke all on public.grit_training_documents from public, anon, authenticated;
grant select, insert, update on public.grit_training_documents to authenticated;

create policy grit_document_read on public.grit_training_documents for select to authenticated
  using (
    ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
      select 1 from public.grit_athletes as athlete
      where athlete.id = grit_training_documents.athlete_id and athlete.coach_id = (select auth.uid())
    ))
    or (visible_to_linked and exists (
      select 1 from public.grit_access as link
      where link.athlete_id = grit_training_documents.athlete_id and link.user_id = (select auth.uid())
    ))
  );

create policy grit_document_insert on public.grit_training_documents for insert to authenticated
  with check (
    (select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
      select 1 from public.grit_athletes as athlete
      where athlete.id = grit_training_documents.athlete_id and athlete.coach_id = (select auth.uid())
    )
  );

create policy grit_document_update on public.grit_training_documents for update to authenticated
  using (
    (select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
      select 1 from public.grit_athletes as athlete
      where athlete.id = grit_training_documents.athlete_id and athlete.coach_id = (select auth.uid())
    )
  )
  with check (
    (select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
      select 1 from public.grit_athletes as athlete
      where athlete.id = grit_training_documents.athlete_id and athlete.coach_id = (select auth.uid())
    )
  );

commit;
