-- Team chat: DMs, relaxed channel keys, pinned messages.

alter table public.esi_team_chat_messages
  drop constraint if exists esi_team_chat_channel_check;

create table if not exists public.esi_team_chat_dm_threads (
  id uuid primary key default gen_random_uuid(),
  email_a text not null,
  email_b text not null,
  created_at timestamptz not null default now(),
  constraint esi_team_chat_dm_emails_ordered check (email_a < email_b),
  constraint esi_team_chat_dm_unique unique (email_a, email_b)
);

create index if not exists idx_esi_team_chat_dm_email_a on public.esi_team_chat_dm_threads (email_a);
create index if not exists idx_esi_team_chat_dm_email_b on public.esi_team_chat_dm_threads (email_b);

create table if not exists public.esi_team_chat_pins (
  id uuid primary key default gen_random_uuid(),
  channel text not null,
  message_id uuid not null references public.esi_team_chat_messages(id) on delete cascade,
  pinned_by_email text not null,
  created_at timestamptz not null default now(),
  constraint esi_team_chat_pins_unique unique (channel, message_id)
);

create index if not exists idx_esi_team_chat_pins_channel
  on public.esi_team_chat_pins (channel, created_at desc);

alter table public.esi_team_chat_dm_threads enable row level security;
alter table public.esi_team_chat_pins enable row level security;
