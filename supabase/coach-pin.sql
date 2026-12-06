begin;

create table grit_private.coach_pin (
  coach_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique check (length(token_hash)=64),
  pin_hash text,
  setup_expires timestamptz not null,
  failures integer not null default 0,
  unlock_at timestamptz
);
alter table grit_private.coach_pin enable row level security;
revoke all on grit_private.coach_pin from public, anon, authenticated;
grant select,update on grit_private.coach_pin to service_role;

create function public.grit_prepare_coach_pin(coach_email text)
returns text language plpgsql security invoker set search_path = '' as $$
declare coach uuid;
declare token text;
begin
  select u.id into strict coach from auth.users u
    where lower(u.email)=lower(btrim(coach_email))
      and u.email_confirmed_at is not null and u.raw_app_meta_data->>'role'='coach';
  token := encode(extensions.gen_random_bytes(32),'hex');
  insert into grit_private.coach_pin(coach_id,token_hash,setup_expires)
    values (coach,encode(extensions.digest(token,'sha256'),'hex'),now()+interval '20 minutes')
  on conflict (coach_id) do update set token_hash=excluded.token_hash, setup_expires=excluded.setup_expires,
    pin_hash=null, failures=0, unlock_at=null;
  return 'https://thepivotproject.github.io/GRIT/?v=23#roster/coach/' || token;
end;
$$;

create function public.grit_verify_coach_pin(digest text, operation text, proof text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare access grit_private.coach_pin%rowtype;
begin
  select p.* into access from grit_private.coach_pin p
    where p.token_hash=digest for update;
  if not found or (access.pin_hash is null and access.setup_expires<=now()) then
    return jsonb_build_object('state','invalid');
  end if;
  if operation='status' then
    return jsonb_build_object('state',case when access.pin_hash is null then 'setup' else 'login' end);
  end if;
  if proof is null or length(proof)<>64 then return jsonb_build_object('state','invalid'); end if;
  if access.unlock_at>now() then return jsonb_build_object('state','locked'); end if;
  if access.pin_hash is null and operation='setup' then
    update grit_private.coach_pin set pin_hash=extensions.crypt(proof,extensions.gen_salt('bf',10)) where coach_id=access.coach_id;
  elsif access.pin_hash is null or operation<>'login' then
    return jsonb_build_object('state',case when access.pin_hash is null then 'setup' else 'login' end);
  elsif access.pin_hash<>extensions.crypt(proof,access.pin_hash) then
    update grit_private.coach_pin
      set failures=case when access.unlock_at is not null then 1 else access.failures+1 end,
          unlock_at=case when access.unlock_at is null and access.failures>=4 then now()+interval '15 minutes' end
      where coach_id=access.coach_id;
    return jsonb_build_object('state',case when access.unlock_at is null and access.failures>=4 then 'locked' else 'wrong' end);
  else
    update grit_private.coach_pin set failures=0,unlock_at=null where coach_id=access.coach_id;
  end if;
  return jsonb_build_object('state','verified','member',access.coach_id);
end;
$$;

revoke all on function public.grit_prepare_coach_pin(text) from public, anon, authenticated, service_role;
revoke all on function public.grit_verify_coach_pin(text,text,text) from public, anon, authenticated;
grant execute on function public.grit_verify_coach_pin(text,text,text) to service_role;

commit;
