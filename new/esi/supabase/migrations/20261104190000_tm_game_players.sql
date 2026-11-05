-- Time Machine game players. Separate from auth.users, waitlist, and billing.
-- Service role only. Emails are not readable by the product session.

create table if not exists public.tm_players (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  email text not null,
  email_verified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint tm_players_username_unique unique (username),
  constraint tm_players_email_unique unique (email),
  constraint tm_players_username_format check (username ~ '^[a-z][a-z0-9_]{2,19}$'),
  constraint tm_players_email_format check (position('@' in email) > 1)
);

create table if not exists public.tm_email_tokens (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.tm_players (id) on delete cascade,
  token_hash text not null unique,
  purpose text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint tm_email_tokens_purpose check (purpose in ('verify', 'signin'))
);

create index if not exists tm_email_tokens_player_idx on public.tm_email_tokens (player_id, created_at desc);

create table if not exists public.tm_player_sessions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.tm_players (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.tm_runs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.tm_players (id) on delete cascade,
  challenge_id text not null,
  challenge_version integer not null,
  mode text not null,
  opponent_id uuid references public.tm_players (id),
  opponent_time_ms integer,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'open',
  constraint tm_runs_mode check (mode in ('beat-doud', 'beat-player', 'record')),
  constraint tm_runs_status check (status in ('open', 'verified', 'rejected'))
);

create index if not exists tm_runs_player_idx on public.tm_runs (player_id, started_at desc);

create table if not exists public.tm_run_moves (
  run_id uuid not null references public.tm_runs (id) on delete cascade,
  seq integer not null,
  direction text not null,
  from_index integer not null,
  to_index integer not null,
  received_at timestamptz not null,
  primary key (run_id, seq),
  constraint tm_run_moves_direction check (direction in ('rewind', 'fast-forward'))
);

create table if not exists public.tm_results (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null unique references public.tm_runs (id) on delete cascade,
  player_id uuid not null references public.tm_players (id) on delete cascade,
  challenge_id text not null,
  challenge_version integer not null,
  time_ms integer not null,
  move_count integer not null,
  created_at timestamptz not null default now(),
  constraint tm_results_time_positive check (time_ms > 0),
  constraint tm_results_moves_positive check (move_count > 0)
);

create index if not exists tm_results_board_idx
  on public.tm_results (challenge_id, challenge_version, time_ms);

create index if not exists tm_results_player_idx on public.tm_results (player_id, time_ms);

alter table public.tm_players enable row level security;
alter table public.tm_email_tokens enable row level security;
alter table public.tm_player_sessions enable row level security;
alter table public.tm_runs enable row level security;
alter table public.tm_run_moves enable row level security;
alter table public.tm_results enable row level security;

revoke all on table public.tm_players from public, anon, authenticated;
revoke all on table public.tm_email_tokens from public, anon, authenticated;
revoke all on table public.tm_player_sessions from public, anon, authenticated;
revoke all on table public.tm_runs from public, anon, authenticated;
revoke all on table public.tm_run_moves from public, anon, authenticated;
revoke all on table public.tm_results from public, anon, authenticated;

grant select, insert, update, delete on table public.tm_players to service_role;
grant select, insert, update, delete on table public.tm_email_tokens to service_role;
grant select, insert, update, delete on table public.tm_player_sessions to service_role;
grant select, insert, update, delete on table public.tm_runs to service_role;
grant select, insert, update, delete on table public.tm_run_moves to service_role;
grant select, insert, update, delete on table public.tm_results to service_role;

-- RLS with no policy denies service_role when that role does not bypass RLS.
-- Grants alone also stay invisible until PostgREST reloads its schema cache.
do $$
declare
  t text;
begin
  foreach t in array array[
    'tm_players',
    'tm_email_tokens',
    'tm_player_sessions',
    'tm_runs',
    'tm_run_moves',
    'tm_results'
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
