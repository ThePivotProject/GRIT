begin;

-- Replace the public SECURITY DEFINER roster RPC with a minimal, row-scoped directory.
create table if not exists public.grit_card_roster (
  athlete_id uuid primary key references public.grit_athletes(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100)
);
alter table public.grit_card_roster enable row level security;
revoke all on public.grit_card_roster from public,anon,authenticated;
grant select on public.grit_card_roster to authenticated;

drop policy if exists grit_card_roster_same_coach on public.grit_card_roster;
create policy grit_card_roster_same_coach on public.grit_card_roster for select to authenticated
using (
  ((select auth.jwt()->'app_metadata'->>'role')='coach' and coach_id=(select auth.uid()))
  or (
    (select auth.jwt()->'app_metadata'->>'role')='athlete'
    and exists (
      select 1 from public.grit_access link
        join public.grit_athletes own on own.id=link.athlete_id
      where link.user_id=(select auth.uid()) and link.role='athlete'
        and own.coach_id=grit_card_roster.coach_id
    )
  )
);

create schema if not exists grit_private;
revoke all on schema grit_private from public,anon,authenticated;
create or replace function grit_private.sync_grit_card_roster()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into public.grit_card_roster(athlete_id,coach_id,display_name)
  values (new.id,new.coach_id,new.display_name)
  on conflict (athlete_id) do update set coach_id=excluded.coach_id,display_name=excluded.display_name;
  return new;
end;
$$;
revoke all on function grit_private.sync_grit_card_roster() from public,anon,authenticated;

drop trigger if exists grit_card_roster_sync on public.grit_athletes;
create trigger grit_card_roster_sync after insert or update of coach_id,display_name on public.grit_athletes
  for each row execute function grit_private.sync_grit_card_roster();

insert into public.grit_card_roster(athlete_id,coach_id,display_name)
select id,coach_id,display_name from public.grit_athletes where coach_id is not null
on conflict (athlete_id) do update set coach_id=excluded.coach_id,display_name=excluded.display_name;

drop function if exists public.grit_card_roster();

commit;
