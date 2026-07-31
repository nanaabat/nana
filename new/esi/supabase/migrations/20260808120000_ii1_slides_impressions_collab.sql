-- II.I: multi-slide posts, feed impressions, process collab invites.

alter table public.esi_profile_moments
  add column if not exists media_slides jsonb not null default '[]'::jsonb;

comment on column public.esi_profile_moments.media_slides is
  'Ordered slide list [{url, mediaKind, sortOrder}]. First slide mirrors media_url when present.';

create table if not exists public.esi_moment_impressions (
  id uuid primary key default gen_random_uuid(),
  viewer_user_id uuid not null references auth.users(id) on delete cascade,
  moment_id uuid not null references public.esi_profile_moments(id) on delete cascade,
  dwell_ms integer not null default 0 check (dwell_ms >= 0 and dwell_ms <= 600000),
  created_at timestamptz not null default now()
);

create index if not exists esi_moment_impressions_moment_created_idx
  on public.esi_moment_impressions (moment_id, created_at desc);

create index if not exists esi_moment_impressions_viewer_created_idx
  on public.esi_moment_impressions (viewer_user_id, created_at desc);

alter table public.esi_moment_impressions enable row level security;

drop policy if exists "Viewers insert own impressions" on public.esi_moment_impressions;
create policy "Viewers insert own impressions"
  on public.esi_moment_impressions for insert
  with check (auth.uid() = viewer_user_id);

drop policy if exists "Viewers read own impressions" on public.esi_moment_impressions;
create policy "Viewers read own impressions"
  on public.esi_moment_impressions for select
  using (auth.uid() = viewer_user_id);

comment on table public.esi_moment_impressions is
  'Feed viewport impressions and dwell for II.I ranking and creator insights.';

create table if not exists public.esi_moment_collab_invites (
  id uuid primary key default gen_random_uuid(),
  source_moment_id uuid not null references public.esi_profile_moments(id) on delete cascade,
  inviter_user_id uuid not null references auth.users(id) on delete cascade,
  invitee_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'revoked')),
  accepted_moment_id uuid null references public.esi_profile_moments(id) on delete set null,
  note text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_moment_collab_invites_not_self check (inviter_user_id <> invitee_user_id)
);

create unique index if not exists esi_moment_collab_invites_pending_uidx
  on public.esi_moment_collab_invites (source_moment_id, invitee_user_id)
  where status = 'pending';

create index if not exists esi_moment_collab_invites_invitee_status_idx
  on public.esi_moment_collab_invites (invitee_user_id, status, created_at desc);

create index if not exists esi_moment_collab_invites_inviter_status_idx
  on public.esi_moment_collab_invites (inviter_user_id, status, created_at desc);

alter table public.esi_moment_collab_invites enable row level security;

drop policy if exists "Collab invite parties read" on public.esi_moment_collab_invites;
create policy "Collab invite parties read"
  on public.esi_moment_collab_invites for select
  using (auth.uid() = inviter_user_id or auth.uid() = invitee_user_id);

comment on table public.esi_moment_collab_invites is
  'Remake / double-post collab invites on an II.I moment. Accept lets invitee add process and publish a linked remake.';
