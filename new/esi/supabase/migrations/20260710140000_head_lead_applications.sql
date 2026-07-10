-- Head Beta Lead applications from /beta-leads.

create table if not exists public.head_lead_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  city_timezone text,
  portfolio_url text,
  why_you text not null,
  networks text not null,
  commit_six_months boolean not null default false,
  understand_comp_after_commit boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'reviewing', 'accepted', 'declined')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint head_lead_applications_name_len check (char_length(name) between 1 and 200),
  constraint head_lead_applications_email_len check (char_length(email) between 3 and 200),
  constraint head_lead_applications_why_len check (char_length(why_you) between 20 and 4000),
  constraint head_lead_applications_networks_len check (char_length(networks) between 10 and 4000)
);

create index if not exists idx_head_lead_applications_email
  on public.head_lead_applications (lower(email));

create index if not exists idx_head_lead_applications_status_created
  on public.head_lead_applications (status, created_at desc);

alter table public.head_lead_applications enable row level security;
