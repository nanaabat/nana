-- Testing-station ops: admin audit + optional about-to-start send timestamp.

alter table public.beta_test_session_marks
  add column if not exists about_to_start_sent_at timestamptz;

alter table public.beta_test_session_marks
  add column if not exists last_admin_action_at timestamptz;

alter table public.beta_test_session_marks
  add column if not exists last_admin_action text;

comment on column public.beta_test_session_marks.about_to_start_sent_at is
  'Optional nudge before the hour block; reserved for future email.';
comment on column public.beta_test_session_marks.last_admin_action is
  'Last admin override: manual_pretest | manual_mark_done | etc.';
