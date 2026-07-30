-- Allow admin-triggered manual Issue Care prompt stages.

alter table public.program_prompt_sends
  drop constraint if exists program_prompt_sends_stage_check;

alter table public.program_prompt_sends
  add constraint program_prompt_sends_stage_check
  check (stage in ('morning', 'during', 'eod', 'weekly', 'manual', 'manual_weekly'));
