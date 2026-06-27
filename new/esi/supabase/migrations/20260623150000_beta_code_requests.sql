-- Pro beta invite code requests (from waitlist / marketing).

create table if not exists public.beta_code_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint beta_code_requests_email_unique unique (email)
);

create index if not exists idx_beta_code_requests_created on public.beta_code_requests (created_at desc);

alter table public.beta_code_requests enable row level security;
