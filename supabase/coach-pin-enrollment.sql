begin;

grant insert on grit_private.coach_pin to service_role;

create function public.grit_enroll_coach_pin(coach uuid, digest text)
returns void language sql security invoker set search_path = '' as $$
  insert into grit_private.coach_pin(coach_id,token_hash,setup_expires)
    values (coach,digest,now()+interval '20 minutes')
  on conflict (coach_id) do update set token_hash=excluded.token_hash,
    setup_expires=excluded.setup_expires,pin_hash=null,failures=0,unlock_at=null;
$$;

revoke all on function public.grit_enroll_coach_pin(uuid,text) from public, anon, authenticated;
grant execute on function public.grit_enroll_coach_pin(uuid,text) to service_role;

commit;
