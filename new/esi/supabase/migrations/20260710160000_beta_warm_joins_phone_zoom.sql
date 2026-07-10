-- Phone for Zoom reminders on warm joins.

alter table public.beta_warm_joins
  add column if not exists phone text,
  add column if not exists zoom_invite_sent_at timestamptz;

alter table public.beta_warm_joins
  drop constraint if exists beta_warm_joins_phone_len;

alter table public.beta_warm_joins
  add constraint beta_warm_joins_phone_len
  check (phone is null or char_length(phone) between 7 and 32);
