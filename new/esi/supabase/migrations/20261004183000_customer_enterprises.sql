-- Company account: one invoice, many teams, a person may sit on more than one team.
-- Standalone teams stay one person, one team. That rule is enforced in the API.

drop index if exists public.idx_customer_team_members_email_one_team;
drop index if exists public.idx_customer_team_members_user_one_team;

create table if not exists public.customer_enterprises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  billing_user_id uuid not null,
  email_domain text not null,
  sso_issuer text,
  sso_client_id text,
  seat_count integer not null check (seat_count >= 1 and seat_count <= 200),
  stripe_subscription_id text,
  directory_token text unique,
  directory_team_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.customer_enterprise_members (
  id uuid primary key default gen_random_uuid(),
  enterprise_id uuid not null references public.customer_enterprises (id) on delete cascade,
  user_id uuid,
  email text not null,
  role text not null check (role in ('billing', 'admin')),
  created_at timestamptz not null default now(),
  unique (enterprise_id, email)
);

alter table public.customer_teams
  add column if not exists enterprise_id uuid references public.customer_enterprises (id);

alter table public.customer_teams
  add column if not exists stripe_subscription_id text;

alter table public.customer_enterprises
  drop constraint if exists customer_enterprises_directory_team_fk;

alter table public.customer_enterprises
  add constraint customer_enterprises_directory_team_fk
  foreign key (directory_team_id) references public.customer_teams (id);

create index if not exists idx_customer_teams_enterprise
  on public.customer_teams (enterprise_id);

create table if not exists public.customer_team_audit (
  id uuid primary key default gen_random_uuid(),
  enterprise_id uuid references public.customer_enterprises (id) on delete cascade,
  team_id uuid references public.customer_teams (id) on delete cascade,
  actor_id uuid not null,
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_team_audit_enterprise
  on public.customer_team_audit (enterprise_id, created_at);

alter table public.customer_enterprises enable row level security;
alter table public.customer_enterprise_members enable row level security;
alter table public.customer_team_audit enable row level security;

create or replace function public.user_is_customer_enterprise_admin(p_enterprise_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.customer_enterprise_members m
    where m.enterprise_id = p_enterprise_id
      and m.user_id = auth.uid()
      and m.role in ('billing', 'admin')
  );
$$;

revoke all on function public.user_is_customer_enterprise_admin(uuid) from public;
grant execute on function public.user_is_customer_enterprise_admin(uuid) to authenticated;

drop policy if exists customer_enterprises_select on public.customer_enterprises;
create policy customer_enterprises_select
  on public.customer_enterprises for select
  to authenticated
  using (
    billing_user_id = auth.uid()
    or public.user_is_customer_enterprise_admin(id)
  );

drop policy if exists customer_enterprise_members_select on public.customer_enterprise_members;
create policy customer_enterprise_members_select
  on public.customer_enterprise_members for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.user_is_customer_enterprise_admin(enterprise_id)
  );

drop policy if exists customer_team_audit_select on public.customer_team_audit;
create policy customer_team_audit_select
  on public.customer_team_audit for select
  to authenticated
  using (
    enterprise_id is not null
    and public.user_is_customer_enterprise_admin(enterprise_id)
  );
