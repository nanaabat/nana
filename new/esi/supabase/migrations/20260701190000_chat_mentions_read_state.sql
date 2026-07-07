-- @mentions + read cursors for Beta Lounge and Team chat.

create table if not exists public.esi_chat_mentions (
  id uuid primary key default gen_random_uuid(),
  surface text not null check (surface in ('beta_lounge', 'team_chat')),
  message_id text not null,
  feed_key text not null,
  mentioned_email text not null,
  author_email text not null,
  body_preview text not null default '',
  created_at timestamptz not null default now(),
  constraint esi_chat_mentions_preview_len check (char_length(body_preview) <= 200)
);

create index if not exists idx_esi_chat_mentions_recipient
  on public.esi_chat_mentions (mentioned_email, created_at desc);

create index if not exists idx_esi_chat_mentions_feed
  on public.esi_chat_mentions (surface, feed_key, created_at desc);

create table if not exists public.esi_chat_read_cursors (
  user_email text not null,
  surface text not null check (surface in ('beta_lounge', 'team_chat')),
  feed_key text not null,
  last_read_at timestamptz not null default now(),
  primary key (user_email, surface, feed_key)
);

alter table public.esi_chat_mentions enable row level security;
alter table public.esi_chat_read_cursors enable row level security;
