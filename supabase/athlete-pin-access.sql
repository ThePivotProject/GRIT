-- Coach-issued athlete PIN links. Each account is linked to one roster athlete,
-- and the athlete chooses their own four-digit PIN without email delivery.
begin;

create table grit_private.athlete_pin (
  athlete_id uuid primary key references public.grit_athletes(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  token_hash text not null unique check (length(token_hash)=64),
  pin_hash text,
  setup_expires timestamptz not null default (now() + interval '7 days'),
  failures integer not null default 0,
  unlock_at timestamptz
);
alter table grit_private.athlete_pin enable row level security;
revoke all on grit_private.athlete_pin from public,anon,authenticated;
grant select,insert,update,delete on grit_private.athlete_pin to service_role;

create or replace function public.grit_issue_athlete_pin(coach uuid, athlete uuid, member uuid, digest text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare previous_user uuid;
begin
  perform 1 from public.grit_athletes a where a.id=athlete and a.coach_id=coach for update;
  if not found then raise exception 'Athlete is outside your roster' using errcode='42501'; end if;

  select p.user_id into previous_user from grit_private.athlete_pin p where p.athlete_id=athlete for update;
  if previous_user is not null then
    delete from public.grit_access a where a.athlete_id=athlete and a.user_id=previous_user and a.role='athlete';
  end if;
  insert into grit_private.athlete_pin(athlete_id,user_id,token_hash)
    values (athlete,member,digest)
    on conflict (athlete_id) do update set user_id=excluded.user_id,token_hash=excluded.token_hash,
      pin_hash=null,setup_expires=excluded.setup_expires,failures=0,unlock_at=null;
  return previous_user;
end;
$$;

create or replace function public.grit_verify_athlete_pin(digest text, operation text, proof text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare link grit_private.athlete_pin%rowtype;
begin
  select * into link from grit_private.athlete_pin p where p.token_hash=digest for update;
  if not found or (link.pin_hash is null and link.setup_expires <= now()) then
    return jsonb_build_object('state','invalid');
  end if;
  if operation='status' then
    return jsonb_build_object('state',case when link.pin_hash is null then 'setup' else 'login' end);
  end if;
  if proof is null or length(proof)<>64 then return jsonb_build_object('state','invalid'); end if;
  if link.unlock_at > now() then return jsonb_build_object('state','locked'); end if;

  if link.pin_hash is null then
    if operation<>'setup' then return jsonb_build_object('state','setup'); end if;
    update grit_private.athlete_pin p set pin_hash=extensions.crypt(proof,extensions.gen_salt('bf',10))
      where p.athlete_id=link.athlete_id;
    insert into public.grit_access(athlete_id,user_id,role) values (link.athlete_id,link.user_id,'athlete');
  elsif operation<>'login' then
    return jsonb_build_object('state','login');
  elsif link.pin_hash<>extensions.crypt(proof,link.pin_hash) then
    update grit_private.athlete_pin p
      set failures=case when p.unlock_at is not null then 1 else p.failures+1 end,
          unlock_at=case when p.unlock_at is null and p.failures>=4 then now()+interval '15 minutes' end
      where p.athlete_id=link.athlete_id;
    return jsonb_build_object('state',case when link.unlock_at is null and link.failures>=4 then 'locked' else 'wrong' end);
  else
    update grit_private.athlete_pin p set failures=0,unlock_at=null where p.athlete_id=link.athlete_id;
  end if;
  return jsonb_build_object('state','verified','member',link.user_id);
end;
$$;

revoke all on function public.grit_issue_athlete_pin(uuid,uuid,uuid,text), public.grit_verify_athlete_pin(text,text,text)
  from public,anon,authenticated,service_role;
grant execute on function public.grit_issue_athlete_pin(uuid,uuid,uuid,text), public.grit_verify_athlete_pin(text,text,text)
  to service_role;

commit;
