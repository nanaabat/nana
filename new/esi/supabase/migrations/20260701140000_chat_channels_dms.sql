-- Custom channels + DMs for Beta Lounge; custom channels for Team chat.

create table if not exists public.beta_lounge_custom_channels (
  slug text primary key,
  label text not null,
  description text not null default '',
  created_by_email text not null,
  created_at timestamptz not null default now(),
  constraint beta_lounge_custom_slug_len check (char_length(slug) between 2 and 48),
  constraint beta_lounge_custom_label_len check (char_length(label) between 2 and 64)
);

create table if not exists public.beta_lounge_dm_threads (
  id uuid primary key default gen_random_uuid(),
  email_a text not null,
  email_b text not null,
  created_at timestamptz not null default now(),
  constraint beta_lounge_dm_emails_ordered check (email_a < email_b),
  constraint beta_lounge_dm_unique unique (email_a, email_b)
);

create table if not exists public.beta_lounge_dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.beta_lounge_dm_threads(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  author_email text not null,
  body text not null,
  parent_id uuid references public.beta_lounge_dm_messages(id) on delete cascade,
  is_staff boolean not null default false,
  created_at timestamptz not null default now(),
  constraint beta_lounge_dm_body_len check (char_length(body) <= 4000)
);

create index if not exists idx_beta_lounge_dm_messages_thread
  on public.beta_lounge_dm_messages (thread_id, created_at asc);

create table if not exists public.esi_team_chat_custom_channels (
  slug text primary key,
  label text not null,
  description text not null default '',
  created_by_email text not null,
  created_at timestamptz not null default now(),
  constraint esi_team_custom_slug_len check (char_length(slug) between 2 and 48)
);

alter table public.beta_lounge_threads
  drop constraint if exists beta_lounge_threads_kind_check;

alter table public.beta_lounge_custom_channels enable row level security;
alter table public.beta_lounge_dm_threads enable row level security;
alter table public.beta_lounge_dm_messages enable row level security;
alter table public.esi_team_chat_custom_channels enable row level security;
