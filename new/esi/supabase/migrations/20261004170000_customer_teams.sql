-- Customer teams: one paid account, many vaults, named seats, one Team Line.
-- This is not the ESI admin roster. A studio such as FomrFamr owns this row.

create table if not exists public.customer_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null,
  seat_count integer not null check (seat_count >= 1 and seat_count <= 200),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.customer_teams (id) on delete cascade,
  user_id uuid,
  email text not null,
  role text not null check (role in ('owner', 'member')),
  status text not null check (status in ('active', 'invited')),
  created_at timestamptz not null default now(),
  unique (team_id, email)
);

create index if not exists idx_customer_team_members_user
  on public.customer_team_members (user_id);

create index if not exists idx_customer_team_members_email
  on public.customer_team_members (email);

-- One person, one team. Named seat, same model as an Autodesk user on a hub.
create unique index if not exists idx_customer_team_members_email_one_team
  on public.customer_team_members (lower(email));

create unique index if not exists idx_customer_team_members_user_one_team
  on public.customer_team_members (user_id)
  where user_id is not null;

-- One Team Line, many sublines. Messages are read and written through /api/messages.
create table if not exists public.customer_team_lines (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.customer_teams (id) on delete cascade,
  slug text not null,
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  unique (team_id, slug)
);

create index if not exists idx_customer_team_lines_team
  on public.customer_team_lines (team_id, created_at);

create table if not exists public.customer_team_line_messages (
  id uuid primary key default gen_random_uuid(),
  line_id uuid not null references public.customer_team_lines (id) on delete cascade,
  author_id uuid not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_team_line_messages_line
  on public.customer_team_line_messages (line_id, created_at);

alter table public.projects
  add column if not exists team_id uuid references public.customer_teams (id);

create index if not exists idx_projects_team_id on public.projects (team_id);

alter table public.customer_teams enable row level security;
alter table public.customer_team_members enable row level security;
alter table public.customer_team_lines enable row level security;
alter table public.customer_team_line_messages enable row level security;

create or replace function public.user_is_customer_team_member(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.customer_team_members m
    where m.team_id = p_team_id
      and m.user_id = auth.uid()
      and m.status = 'active'
  );
$$;

revoke all on function public.user_is_customer_team_member(uuid) from public;
grant execute on function public.user_is_customer_team_member(uuid) to authenticated;

drop policy if exists customer_teams_select_member on public.customer_teams;
create policy customer_teams_select_member
  on public.customer_teams for select
  to authenticated
  using (owner_id = auth.uid() or public.user_is_customer_team_member(id));

drop policy if exists customer_team_members_select on public.customer_team_members;
create policy customer_team_members_select
  on public.customer_team_members for select
  to authenticated
  using (
    user_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.user_is_customer_team_member(team_id)
  );

drop policy if exists customer_team_lines_select on public.customer_team_lines;
create policy customer_team_lines_select
  on public.customer_team_lines for select
  to authenticated
  using (public.user_is_customer_team_member(team_id));

drop policy if exists customer_team_line_messages_select on public.customer_team_line_messages;
create policy customer_team_line_messages_select
  on public.customer_team_line_messages for select
  to authenticated
  using (
    exists (
      select 1 from public.customer_team_lines l
      where l.id = line_id
        and public.user_is_customer_team_member(l.team_id)
    )
  );
