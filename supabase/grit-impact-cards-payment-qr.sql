begin;

-- Expand the private self-reflection with values and contribution signals.
alter table public.grit_self_reflections
  add column if not exists integrity smallint,
  add column if not exists contribution smallint,
  add column if not exists impact_area text,
  add column if not exists impact_note text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='grit_self_reflections_integrity_check') then
    alter table public.grit_self_reflections add constraint grit_self_reflections_integrity_check
      check (integrity between 1 and 5);
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_self_reflections_contribution_check') then
    alter table public.grit_self_reflections add constraint grit_self_reflections_contribution_check
      check (contribution between 1 and 5);
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_self_reflections_impact_area_check') then
    alter table public.grit_self_reflections add constraint grit_self_reflections_impact_area_check
      check (impact_area in ('family','team','school','community','self','private'));
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_self_reflections_impact_note_check') then
    alter table public.grit_self_reflections add constraint grit_self_reflections_impact_note_check
      check (impact_note is null or char_length(impact_note) <= 500);
  end if;
end $$;

comment on column public.grit_self_reflections.integrity is 'Athlete self-reflection on choices matching personal values; never a moral judgment.';
comment on column public.grit_self_reflections.contribution is 'Athlete self-reflection on showing up for other people.';
comment on column public.grit_self_reflections.impact_note is 'Optional private reflection; avoid names and sensitive personal details.';

-- The GRIT Card is weekly encouragement between roster athletes, held for coach review.
create table if not exists public.grit_cards (
  id uuid primary key default gen_random_uuid(),
  sender_athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  recipient_athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  week_start date not null,
  message text not null check (char_length(btrim(message)) between 8 and 500),
  anonymous boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','needs_revision')),
  review_note text check (review_note is null or char_length(review_note) <= 500),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  constraint grit_cards_not_self check (sender_athlete_id <> recipient_athlete_id),
  constraint grit_cards_monday check (extract(isodow from week_start) = 1)
);

create index if not exists grit_cards_inbox on public.grit_cards(recipient_athlete_id,week_start desc)
  where status='approved';
create index if not exists grit_cards_review on public.grit_cards(status,submitted_at)
  where status='pending';
create unique index if not exists grit_cards_one_active_per_week on public.grit_cards(sender_athlete_id,week_start)
  where status in ('pending','approved');

alter table public.grit_cards enable row level security;
revoke all on public.grit_cards from public,anon,authenticated;
grant select,insert on public.grit_cards to authenticated;
grant update(status,review_note,reviewed_at) on public.grit_cards to authenticated;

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
    (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete where athlete.id=grit_cards.sender_athlete_id
      and athlete.coach_id=(select auth.uid()))
  )
);

create policy grit_cards_submit on public.grit_cards for insert to authenticated with check (
  status='pending' and reviewed_at is null and review_note is null
  and week_start=date_trunc('week',timezone('America/Detroit',now()))::date
  and (select auth.jwt()->'app_metadata'->>'role')='athlete'
  and exists (select 1 from public.grit_access link where link.athlete_id=grit_cards.sender_athlete_id
    and link.user_id=(select auth.uid()) and link.role='athlete')
  and exists (
    select 1 from public.grit_athletes sender join public.grit_athletes recipient
      on recipient.coach_id=sender.coach_id
    where sender.id=grit_cards.sender_athlete_id and recipient.id=grit_cards.recipient_athlete_id
      and sender.id<>recipient.id
  )
);

create policy grit_cards_coach_review on public.grit_cards for update to authenticated
  using (
    (select auth.jwt()->'app_metadata'->>'role')='coach'
    and exists (select 1 from public.grit_athletes athlete where athlete.id=grit_cards.sender_athlete_id
      and athlete.coach_id=(select auth.uid()))
  )
  with check (
    (select auth.jwt()->'app_metadata'->>'role')='coach'
    and status in ('approved','needs_revision')
    and exists (select 1 from public.grit_athletes athlete where athlete.id=grit_cards.sender_athlete_id
      and athlete.coach_id=(select auth.uid()))
  );

-- Expose only peer names to an authenticated athlete for choosing a card recipient.
create or replace function public.grit_card_roster()
returns table(athlete_id uuid,display_name text)
language sql stable security definer set search_path=''
as $$
  select peer.id as athlete_id, peer.display_name
  from public.grit_athletes peer
  where peer.coach_id=(
    select own.coach_id from public.grit_access link
      join public.grit_athletes own on own.id=link.athlete_id
    where link.user_id=(select auth.uid()) and link.role='athlete'
      and (select auth.jwt()->'app_metadata'->>'role')='athlete'
    limit 1
  )
  and peer.id<>(
    select link.athlete_id from public.grit_access link
    where link.user_id=(select auth.uid()) and link.role='athlete'
      and (select auth.jwt()->'app_metadata'->>'role')='athlete'
    limit 1
  )
  order by peer.display_name;
$$;
revoke all on function public.grit_card_roster() from public,anon,authenticated;
grant execute on function public.grit_card_roster() to authenticated;
comment on function public.grit_card_roster() is 'Returns only same-coach athlete IDs and display names for a GRIT Card recipient selector.';

-- Payment is now a coach-managed QR image; legacy URL columns are retained but no longer used.
alter table public.grit_payment_options
  add column if not exists qr_image_path text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='grit_payment_options_qr_path_check') then
    alter table public.grit_payment_options add constraint grit_payment_options_qr_path_check
      check (qr_image_path is null or qr_image_path ~ '^[0-9a-f-]{36}/payment-qr[.](jpg|png|webp)$');
  end if;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('grit-payment-qr','grit-payment-qr',false,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false,file_size_limit=2097152,
  allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists grit_payment_qr_coach_read on storage.objects;
drop policy if exists grit_payment_qr_family_read on storage.objects;
drop policy if exists grit_payment_qr_coach_insert on storage.objects;
drop policy if exists grit_payment_qr_coach_update on storage.objects;
drop policy if exists grit_payment_qr_coach_delete on storage.objects;

create policy grit_payment_qr_coach_read on storage.objects for select to authenticated
using (bucket_id='grit-payment-qr'
  and (select auth.jwt()->'app_metadata'->>'role')='coach'
  and name=any(array[(select auth.uid())::text||'/payment-qr.jpg',(select auth.uid())::text||'/payment-qr.png',(select auth.uid())::text||'/payment-qr.webp']));

create policy grit_payment_qr_family_read on storage.objects for select to authenticated
using (bucket_id='grit-payment-qr'
  and (select auth.jwt()->'app_metadata'->>'grit_pin_family')='true'
  and exists (
    select 1 from public.grit_athletes athlete
      join public.grit_access link on link.athlete_id=athlete.id
      join public.grit_payment_options options on options.coach_id=athlete.coach_id
    where link.user_id=(select auth.uid()) and link.role='family'
      and athlete.coach_id::text=split_part(storage.objects.name,'/',1)
      and options.qr_image_path=storage.objects.name
  ));

create policy grit_payment_qr_coach_insert on storage.objects for insert to authenticated
with check (bucket_id='grit-payment-qr'
  and (select auth.jwt()->'app_metadata'->>'role')='coach'
  and name ~ ('^'||(select auth.uid())::text||'/payment-qr[.](jpg|png|webp)$'));

create policy grit_payment_qr_coach_update on storage.objects for update to authenticated
using (bucket_id='grit-payment-qr'
  and (select auth.jwt()->'app_metadata'->>'role')='coach'
  and name ~ ('^'||(select auth.uid())::text||'/payment-qr[.](jpg|png|webp)$'))
with check (bucket_id='grit-payment-qr'
  and (select auth.jwt()->'app_metadata'->>'role')='coach'
  and name ~ ('^'||(select auth.uid())::text||'/payment-qr[.](jpg|png|webp)$'));

create policy grit_payment_qr_coach_delete on storage.objects for delete to authenticated
using (bucket_id='grit-payment-qr'
  and (select auth.jwt()->'app_metadata'->>'role')='coach'
  and name ~ ('^'||(select auth.uid())::text||'/payment-qr[.](jpg|png|webp)$'));

-- Families may retrieve payment options; athlete accounts cannot read them.
drop policy if exists linked_read_payment_options on public.grit_payment_options;
create policy linked_read_payment_options on public.grit_payment_options for select to authenticated
using ((select auth.jwt()->'app_metadata'->>'grit_pin_family')='true' and exists (
  select 1 from public.grit_athletes athlete join public.grit_access link on link.athlete_id=athlete.id
  where athlete.coach_id=grit_payment_options.coach_id and link.user_id=(select auth.uid()) and link.role='family'
));

commit;
