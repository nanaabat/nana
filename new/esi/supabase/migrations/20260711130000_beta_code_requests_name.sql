-- Persist applicant name for beta code requests (email greetings + admin resend).

alter table public.beta_code_requests
  add column if not exists name text;

comment on column public.beta_code_requests.name is
  'Applicant full name from the join form; used for outbound email greetings.';
