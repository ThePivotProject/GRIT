begin;

alter table public.grit_cards
  add column if not exists share_with_family boolean not null default false;

drop policy if exists grit_cards_read on public.grit_cards;
create policy grit_cards_read on public.grit_cards for select to authenticated using (
  (
    (select auth.jwt()->'app_metadata'->>'role')='athlete'
    and exists (select 1 from public.grit_access link where link.athlete_id=grit_cards.sender_athlete_id
      and link.user_id=(select auth.uid()) and link.role='athlete')
  )
  or (
    status='approved'
    and (select auth.jwt()->'app_metadata'->>'role')='athlete'
    and exists (select 1 from public.grit_access link where link.athlete_id=grit_cards.recipient_athlete_id
      and link.user_id=(select auth.uid()) and link.role='athlete')
  )
  or (
    status='approved' and share_with_family=true
    and exists (select 1 from public.grit_access link where link.athlete_id=grit_cards.recipient_athlete_id
      and link.user_id=(select auth.uid()) and link.role='family')
  )
  or (
    (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete where athlete.id=grit_cards.sender_athlete_id
      and athlete.coach_id=(select auth.uid()))
  )
);

comment on column public.grit_cards.share_with_family is
  'The sender requests family sharing; the card is visible to a linked family account only after coach approval.';

commit;
