-- Internal team chat for admin console (not visible to beta engineers).

create table if not exists public.esi_team_chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel text not null,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  body text not null,
  parent_id uuid references public.esi_team_chat_messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint esi_team_chat_channel_check check (channel in ('general', 'beta', 'product', 'ops')),
  constraint esi_team_chat_body_len check (char_length(body) <= 8000)
);

create index if not exists idx_esi_team_chat_channel_created
  on public.esi_team_chat_messages (channel, created_at asc);

create index if not exists idx_esi_team_chat_parent
  on public.esi_team_chat_messages (parent_id, created_at asc)
  where parent_id is not null;

alter table public.esi_team_chat_messages enable row level security;
