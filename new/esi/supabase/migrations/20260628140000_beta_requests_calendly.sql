-- Track Calendly booking on beta applications.

alter table public.beta_code_requests
  add column if not exists intro_call_booked_at timestamptz;

alter table public.beta_code_requests
  add column if not exists calendly_event_uri text;
