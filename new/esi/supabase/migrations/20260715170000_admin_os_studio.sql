-- Custom Admin OS consoles + per-admin launcher design prefs.

create table if not exists public.esi_admin_custom_consoles (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  label text not null,
  blurb text not null default '',
  accent text,
  body_md text not null default '',
  sort_order integer not null default 100,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_admin_custom_consoles_slug_len check (char_length(slug) between 2 and 48),
  constraint esi_admin_custom_consoles_slug_fmt check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint esi_admin_custom_consoles_label_len check (char_length(label) between 1 and 80),
  constraint esi_admin_custom_consoles_blurb_len check (char_length(blurb) <= 280),
  constraint esi_admin_custom_consoles_body_len check (char_length(body_md) <= 20000),
  constraint esi_admin_custom_consoles_slug_unique unique (slug)
);

create table if not exists public.esi_admin_launcher_prefs (
  admin_email text primary key,
  layout text not null default 'grid',
  hero_title text,
  hero_lede text,
  card_order jsonb not null default '[]'::jsonb,
  hidden_ids jsonb not null default '[]'::jsonb,
  accents jsonb not null default '{}'::jsonb,
  group_by_category boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint esi_admin_launcher_prefs_email_len check (char_length(admin_email) between 3 and 200),
  constraint esi_admin_launcher_prefs_layout check (layout in ('grid', 'list', 'dense'))
);

alter table public.esi_admin_custom_consoles enable row level security;
alter table public.esi_admin_launcher_prefs enable row level security;

comment on table public.esi_admin_custom_consoles is
  'Admin OS Studio — user-defined console shells at /admin/c/{slug}.';
comment on table public.esi_admin_launcher_prefs is
  'Per-admin launcher layout, order, accents, and hide list.';
