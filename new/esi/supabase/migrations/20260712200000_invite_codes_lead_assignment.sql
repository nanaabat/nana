-- Track Head Lead on-demand invite assignment (one code emailed per recruit).

alter table public.invite_codes
  add column if not exists assigned_email text;

alter table public.invite_codes
  add column if not exists assigned_at timestamptz;

alter table public.invite_codes
  add column if not exists assigned_by_lead_id uuid references public.head_beta_leads (id) on delete set null;

create index if not exists idx_invite_codes_assigned_email
  on public.invite_codes (lower(assigned_email))
  where assigned_email is not null;

create index if not exists idx_invite_codes_cohort_available
  on public.invite_codes (cohort_id, created_at)
  where redeemed_by is null
    and revoked_at is null
    and assigned_email is null;
