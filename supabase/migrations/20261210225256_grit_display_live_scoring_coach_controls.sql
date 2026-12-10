begin;

alter table public.grit_display
  add column if not exists score_message text;

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conname='grit_display_score_message_length'
      and conrelid='public.grit_display'::regclass
  ) then
    alter table public.grit_display
      add constraint grit_display_score_message_length
      check (score_message is null or char_length(score_message) <= 240);
  end if;
end $$;

-- Paired displays can read scores anonymously through the existing token-bound
-- SELECT policy. Only authenticated coaches can change the live score row.
grant select (score_deductions, score_message) on public.grit_display to anon;
grant select (score_message) on public.grit_display to authenticated;
grant insert (score_message) on public.grit_display to authenticated;
grant update (score_deductions, score_message) on public.grit_display to authenticated;

comment on column public.grit_display.score_message is
  'Short live coach scoring cue shown on the paired gym display.';

commit;
