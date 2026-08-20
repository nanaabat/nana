-- II.I For You: explicit taste signals (more / less like this). Not public stance edges.

create table if not exists public.esi_feed_viewer_signals (
  id uuid primary key default gen_random_uuid(),
  viewer_user_id uuid not null references auth.users(id) on delete cascade,
  moment_id uuid not null references public.esi_profile_moments(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  signal text not null check (signal in ('more', 'less')),
  created_at timestamptz not null default now()
);

create index if not exists esi_feed_viewer_signals_viewer_signal_idx
  on public.esi_feed_viewer_signals (viewer_user_id, signal, created_at desc);

create index if not exists esi_feed_viewer_signals_author_idx
  on public.esi_feed_viewer_signals (author_user_id, created_at desc);

alter table public.esi_feed_viewer_signals enable row level security;

drop policy if exists "Viewers insert own feed signals" on public.esi_feed_viewer_signals;
create policy "Viewers insert own feed signals"
  on public.esi_feed_viewer_signals for insert
  with check (auth.uid() = viewer_user_id);

drop policy if exists "Viewers read own feed signals" on public.esi_feed_viewer_signals;
create policy "Viewers read own feed signals"
  on public.esi_feed_viewer_signals for select
  using (auth.uid() = viewer_user_id);

comment on table public.esi_feed_viewer_signals is
  'Private For You taste: more/less like this post or author. Powers ranking, not public counts.';
