-- Admin-published changelog + team news (replaces static-only copy when rows exist).

create table if not exists public.esi_changelog_entries (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  era text not null default 'Now',
  date date not null default current_date,
  date_label text not null,
  title text not null,
  teaser text not null default '',
  what_it_is text not null default '',
  how_to_use jsonb not null default '[]'::jsonb,
  published boolean not null default false,
  sort_order int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_changelog_entries_slug_unique unique (slug),
  constraint esi_changelog_entries_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create index if not exists idx_esi_changelog_published
  on public.esi_changelog_entries (published, date desc);

create table if not exists public.esi_team_news_entries (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  tag text not null default 'Community',
  date date not null default current_date,
  date_label text not null,
  title text not null,
  teaser text not null default '',
  thoughts jsonb not null default '[]'::jsonb,
  building jsonb,
  community text,
  published boolean not null default false,
  sort_order int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_team_news_entries_slug_unique unique (slug),
  constraint esi_team_news_entries_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create index if not exists idx_esi_team_news_published
  on public.esi_team_news_entries (published, date desc);

alter table public.esi_changelog_entries enable row level security;
alter table public.esi_team_news_entries enable row level security;

-- Reads/writes via service role API routes only.
