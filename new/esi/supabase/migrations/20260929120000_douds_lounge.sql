-- Douds Lounge: campus room + one chain per campus group.
-- Team Chain stays in esi_team_chat_* and is not opened by these tables.

create table if not exists public.doud_campus_groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  name text not null,
  created_at timestamptz not null default now(),
  constraint doud_campus_groups_slug_unique unique (slug),
  constraint doud_campus_groups_name_len check (char_length(name) between 2 and 80),
  constraint doud_campus_groups_slug_len check (char_length(slug) between 2 and 48)
);

create table if not exists public.doud_campus_group_members (
  group_id uuid not null references public.doud_campus_groups (id) on delete cascade,
  email text not null,
  user_id uuid,
  created_at timestamptz not null default now(),
  primary key (group_id, email),
  constraint doud_campus_group_members_email_len check (char_length(email) between 6 and 200)
);

create index if not exists idx_doud_campus_group_members_email
  on public.doud_campus_group_members (email);

create index if not exists idx_doud_campus_group_members_user
  on public.doud_campus_group_members (user_id)
  where user_id is not null;

create table if not exists public.doud_campus_chain_messages (
  id uuid primary key default gen_random_uuid(),
  channel text not null,
  author_user_id uuid not null,
  author_email text not null,
  author_name text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  constraint doud_campus_chain_channel_len check (char_length(channel) between 2 and 80),
  constraint doud_campus_chain_body_len check (char_length(body) between 1 and 16000)
);

create index if not exists idx_doud_campus_chain_messages_channel
  on public.doud_campus_chain_messages (channel, created_at desc);

alter table public.doud_campus_groups enable row level security;
alter table public.doud_campus_group_members enable row level security;
alter table public.doud_campus_chain_messages enable row level security;
