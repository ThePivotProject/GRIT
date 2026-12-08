begin;

create table public.grit_notifications (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  athlete_id uuid not null references public.grit_athletes(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now()
);
create index grit_notifications_athlete_created_idx on public.grit_notifications(athlete_id, created_at desc);
alter table public.grit_notifications enable row level security;
revoke all on public.grit_notifications from public, anon, authenticated;
grant select on public.grit_notifications to authenticated;
create policy grit_notifications_read on public.grit_notifications for select to authenticated
  using (
    exists (select 1 from public.grit_access as access
      where access.athlete_id = grit_notifications.athlete_id and access.user_id = (select auth.uid()))
    or (
      coach_id = (select auth.uid())
      and (select auth.jwt()->'app_metadata'->>'role') = 'coach'
      and exists (select 1 from public.grit_athletes as athlete
        where athlete.id = grit_notifications.athlete_id and athlete.coach_id = (select auth.uid()))
    )
  );

create table public.grit_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) between 1 and 2048),
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth_key text not null check (char_length(auth_key) between 16 and 64),
  expiration_time timestamptz,
  updated_at timestamptz not null default now()
);
create index grit_push_subscriptions_user_idx on public.grit_push_subscriptions(user_id);
alter table public.grit_push_subscriptions enable row level security;
revoke all on public.grit_push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.grit_push_subscriptions to authenticated;
create policy grit_push_subscription_self_read on public.grit_push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
create policy grit_push_subscription_family_create on public.grit_push_subscriptions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'grit_pin_family') = 'true'
    and exists (select 1 from public.grit_access where user_id = (select auth.uid()))
  );
create policy grit_push_subscription_family_update on public.grit_push_subscriptions for update to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'grit_pin_family') = 'true')
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt()->'app_metadata'->>'grit_pin_family') = 'true'
    and exists (select 1 from public.grit_access where user_id = (select auth.uid()))
  );
create policy grit_push_subscription_family_delete on public.grit_push_subscriptions for delete to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'grit_pin_family') = 'true');

-- VAPID signing material is only readable by the Edge Function service role.
create table public.grit_push_vapid (
  id boolean primary key default true check (id),
  public_key text not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.grit_push_vapid enable row level security;
revoke all on public.grit_push_vapid from public, anon, authenticated;
grant all on public.grit_push_vapid to service_role;

commit;
