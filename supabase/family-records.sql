begin;

create table public.grit_family_notes (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index grit_family_notes_by_athlete on public.grit_family_notes(athlete_id, created_at desc);

create table public.grit_invoices (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  description text not null check (length(btrim(description)) between 1 and 150),
  session_on date not null,
  amount_cents integer not null check (amount_cents between 1 and 1000000),
  published boolean not null default false,
  paid boolean not null default false,
  created_at timestamptz not null default now()
);
create index grit_invoices_by_athlete on public.grit_invoices(athlete_id, session_on desc);

create table public.grit_payment_options (
  coach_id uuid primary key references auth.users(id) on delete cascade,
  paypal_url text check (paypal_url ~ '^https://(www[.])?(paypal[.]me/[A-Za-z0-9]+/?|paypal[.]com/(paypalme/[A-Za-z0-9]+/?|ncp/payment/[A-Za-z0-9]+/?))$'),
  stripe_url text check (stripe_url ~ '^https://buy[.]stripe[.]com/[A-Za-z0-9]+/?$')
);

alter table public.grit_family_notes enable row level security;
alter table public.grit_invoices enable row level security;
alter table public.grit_payment_options enable row level security;
revoke all on public.grit_family_notes, public.grit_invoices, public.grit_payment_options from public, anon, authenticated;

grant select, insert, delete on public.grit_family_notes to authenticated;
grant select, insert on public.grit_invoices to authenticated;
grant update (published, paid) on public.grit_invoices to authenticated;
grant select, insert, update on public.grit_payment_options to authenticated;

create policy coach_manage_family_notes on public.grit_family_notes for all to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
    select 1 from public.grit_athletes a where a.id = athlete_id and a.coach_id = (select auth.uid())))
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
    select 1 from public.grit_athletes a where a.id = athlete_id and a.coach_id = (select auth.uid())));

create policy linked_read_family_notes on public.grit_family_notes for select to authenticated
  using (exists (select 1 from public.grit_access l
    where l.athlete_id = grit_family_notes.athlete_id and l.user_id = (select auth.uid())));

create policy coach_manage_invoices on public.grit_invoices for all to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
    select 1 from public.grit_athletes a where a.id = athlete_id and a.coach_id = (select auth.uid())))
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and exists (
    select 1 from public.grit_athletes a where a.id = athlete_id and a.coach_id = (select auth.uid())));

create policy linked_read_published_invoices on public.grit_invoices for select to authenticated
  using (published and exists (select 1 from public.grit_access l
    where l.athlete_id = grit_invoices.athlete_id and l.user_id = (select auth.uid())));

create policy coach_manage_payment_options on public.grit_payment_options for all to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and coach_id = (select auth.uid()))
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'coach' and coach_id = (select auth.uid()));

create policy linked_read_payment_options on public.grit_payment_options for select to authenticated
  using (exists (select 1 from public.grit_athletes a join public.grit_access l on l.athlete_id = a.id
    where a.coach_id = grit_payment_options.coach_id and l.user_id = (select auth.uid())));

commit;
