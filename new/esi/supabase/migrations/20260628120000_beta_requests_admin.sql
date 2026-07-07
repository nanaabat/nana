-- Admin beta acceptance: status tracking + invite assignment + email audit.

alter table public.beta_code_requests
  add column if not exists status text not null default 'pending';

alter table public.beta_code_requests
  drop constraint if exists beta_code_requests_status_check;

alter table public.beta_code_requests
  add constraint beta_code_requests_status_check
  check (status in ('pending', 'accepted', 'rejected'));

alter table public.beta_code_requests
  add column if not exists invite_code_id uuid references public.invite_codes(id) on delete set null;

alter table public.beta_code_requests
  add column if not exists processed_at timestamptz;

alter table public.beta_code_requests
  add column if not exists processed_by uuid references auth.users(id) on delete set null;

alter table public.beta_code_requests
  add column if not exists email_sent_at timestamptz;

alter table public.beta_code_requests
  add column if not exists admin_notes text;

create index if not exists idx_beta_code_requests_status
  on public.beta_code_requests (status, created_at desc);

create index if not exists idx_invite_codes_unassigned
  on public.invite_codes (cohort_id, created_at)
  where redeemed_by is null and revoked_at is null;
