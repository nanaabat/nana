-- Phone + Zoom tracking on public beta code requests (/beta).

alter table public.beta_code_requests
  add column if not exists phone text,
  add column if not exists zoom_invite_sent_at timestamptz,
  add column if not exists sms_reminder_sent_at timestamptz;

alter table public.beta_code_requests
  drop constraint if exists beta_code_requests_phone_len;

alter table public.beta_code_requests
  add constraint beta_code_requests_phone_len
  check (phone is null or char_length(phone) between 7 and 32);
