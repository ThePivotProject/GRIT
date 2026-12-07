begin;

alter table public.grit_display
  add column if not exists session_prompt_state text not null default 'idle',
  add column if not exists session_prompts jsonb not null default '[]'::jsonb,
  add column if not exists homework_display jsonb not null default '[]'::jsonb;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='grit_display_session_prompt_state_check') then
    alter table public.grit_display add constraint grit_display_session_prompt_state_check
      check (session_prompt_state in ('idle','opening','training','wrapup','homework'));
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_display_session_prompts_check') then
    alter table public.grit_display add constraint grit_display_session_prompts_check
      check (jsonb_typeof(session_prompts)='array' and jsonb_array_length(session_prompts)<=5 and pg_column_size(session_prompts)<=4096);
  end if;
  if not exists (select 1 from pg_constraint where conname='grit_display_homework_display_check') then
    alter table public.grit_display add constraint grit_display_homework_display_check
      check (jsonb_typeof(homework_display)='array' and jsonb_array_length(homework_display)<=3 and pg_column_size(homework_display)<=2048);
  end if;
end $$;

grant select (session_prompt_state,session_prompts,homework_display) on public.grit_display to anon;
grant select (session_prompt_state,session_prompts,homework_display) on public.grit_display to authenticated;
grant update (session_prompt_state,session_prompts,homework_display) on public.grit_display to authenticated;

commit;
