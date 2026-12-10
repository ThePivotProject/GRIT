begin;

alter table public.grit_training
  add column if not exists brief_text text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'grit_training_brief_text_length'
      and conrelid = 'public.grit_training'::regclass
  ) then
    alter table public.grit_training
      add constraint grit_training_brief_text_length
      check (brief_text is null or char_length(brief_text) <= 240);
  end if;
end;
$$;

comment on column public.grit_training.brief_text is
  'Optional coach-written one-line focus or intent for this athlete workout.';

commit;
