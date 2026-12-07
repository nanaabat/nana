-- Doud't Click scores. Doud's own database, not the shared Esi project.
-- Service role only. No emails. A device cookie hash is the only credential.
-- No seeded rows. Apply with scripts/apply-doud-migrations.mjs and DOUD_DATABASE_URL.

create table if not exists public.doud_click_players (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  created_at timestamptz not null default now(),
  constraint doud_click_players_username_unique unique (username),
  constraint doud_click_players_username_format check (username ~ '^[a-z0-9_]{3,16}$')
);

create table if not exists public.doud_click_devices (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.doud_click_players (id) on delete cascade,
  token_hash text not null unique,
  ip_hash text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists doud_click_devices_ip_idx
  on public.doud_click_devices (ip_hash, created_at desc);

create table if not exists public.doud_click_games (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  seed text not null,
  ip_hash text not null,
  player_id uuid references public.doud_click_players (id) on delete set null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  claim_until timestamptz,
  you_points integer,
  doud_points integer,
  you_rounds integer,
  doud_rounds integer,
  rounds_played integer,
  constraint doud_click_games_status check (status in ('open', 'verified', 'rejected')),
  constraint doud_click_games_seed check (seed ~ '^[0-9]{1,10}$'),
  constraint doud_click_games_points check (
    (you_points is null and doud_points is null)
    or (you_points between 0 and 500 and doud_points between 0 and 500)
  ),
  constraint doud_click_games_rounds check (
    (you_rounds is null and doud_rounds is null and rounds_played is null)
    or (
      you_rounds between 0 and 2
      and doud_rounds between 0 and 2
      and rounds_played between 2 and 3
    )
  )
);

create index if not exists doud_click_games_ip_idx
  on public.doud_click_games (ip_hash, created_at desc);

create table if not exists public.doud_click_scores (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null unique references public.doud_click_games (id) on delete cascade,
  player_id uuid not null references public.doud_click_players (id) on delete cascade,
  points integer not null,
  doud_points integer not null,
  you_rounds integer not null,
  doud_rounds integer not null,
  rounds_played integer not null,
  created_at timestamptz not null default now(),
  constraint doud_click_scores_points check (points between 0 and 500 and doud_points between 0 and 500),
  constraint doud_click_scores_rounds check (
    you_rounds between 0 and 2
    and doud_rounds between 0 and 2
    and rounds_played between 2 and 3
  )
);

create index if not exists doud_click_scores_player_idx
  on public.doud_click_scores (player_id, created_at desc);

create index if not exists doud_click_scores_player_points_idx
  on public.doud_click_scores (player_id, points desc);

create index if not exists doud_click_scores_created_idx
  on public.doud_click_scores (created_at desc);

alter table public.doud_click_players enable row level security;
alter table public.doud_click_devices enable row level security;
alter table public.doud_click_games enable row level security;
alter table public.doud_click_scores enable row level security;

revoke all on table public.doud_click_players from public, anon, authenticated;
revoke all on table public.doud_click_devices from public, anon, authenticated;
revoke all on table public.doud_click_games from public, anon, authenticated;
revoke all on table public.doud_click_scores from public, anon, authenticated;

grant select, insert, update, delete on table public.doud_click_players to service_role;
grant select, insert, update, delete on table public.doud_click_devices to service_role;
grant select, insert, update, delete on table public.doud_click_games to service_role;
grant select, insert, update, delete on table public.doud_click_scores to service_role;

do $$
declare
  t text;
begin
  foreach t in array array[
    'doud_click_players',
    'doud_click_devices',
    'doud_click_games',
    'doud_click_scores'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', t || '_service_all', t);
    execute format(
      'create policy %I on public.%I for all to service_role using (true) with check (true)',
      t || '_service_all',
      t
    );
  end loop;
end $$;

notify pgrst, 'reload schema';
