-- SMS reminder tracking on warm joins.

alter table public.beta_warm_joins
  add column if not exists sms_reminder_sent_at timestamptz;
