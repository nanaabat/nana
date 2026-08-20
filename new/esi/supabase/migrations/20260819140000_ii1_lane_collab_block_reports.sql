-- Lane collab (3 friends, 1 lane each), block/report, extended notification kinds.

alter table public.esi_profile_moments
  add column if not exists collab_mode text not null default 'none'
  check (collab_mode in ('none', 'lane_triptych'));

comment on column public.esi_profile_moments.collab_mode is
  'lane_triptych: T lanes are people; feed shows 3-up triptych per step.';

alter table public.esi_moment_collab_invites
  add column if not exists assigned_type_index smallint
  check (assigned_type_index is null or assigned_type_index between 0 and 2);

alter table public.esi_moment_collab_invites
  add column if not exists invite_mode text not null default 'remake'
  check (invite_mode in ('remake', 'lane'));

create table if not exists public.esi_moment_lane_assignments (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.esi_profile_moments(id) on delete cascade,
  type_index smallint not null check (type_index between 0 and 2),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('pending', 'active', 'left')),
  invited_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (moment_id, type_index),
  unique (moment_id, user_id)
);

create index if not exists esi_moment_lane_assignments_moment_idx
  on public.esi_moment_lane_assignments (moment_id, type_index);

alter table public.esi_moment_lane_assignments enable row level security;

drop policy if exists "Lane parties read assignments" on public.esi_moment_lane_assignments;
create policy "Lane parties read assignments"
  on public.esi_moment_lane_assignments for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.esi_profile_moments m
      where m.id = moment_id and m.user_id = auth.uid()
    )
  );

create table if not exists public.esi_user_blocks (
  blocker_user_id uuid not null references auth.users(id) on delete cascade,
  blocked_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_user_id, blocked_user_id),
  check (blocker_user_id <> blocked_user_id)
);

create index if not exists esi_user_blocks_blocker_idx
  on public.esi_user_blocks (blocker_user_id);

alter table public.esi_user_blocks enable row level security;

drop policy if exists "Blockers manage own blocks" on public.esi_user_blocks;
create policy "Blockers manage own blocks"
  on public.esi_user_blocks for all
  using (auth.uid() = blocker_user_id)
  with check (auth.uid() = blocker_user_id);

create table if not exists public.esi_content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  target_kind text not null check (target_kind in ('moment', 'profile', 'comment')),
  target_id text not null,
  reason text not null check (reason in ('spam', 'harassment', 'ip', 'other')),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists esi_content_reports_target_idx
  on public.esi_content_reports (target_kind, target_id, created_at desc);

alter table public.esi_content_reports enable row level security;

drop policy if exists "Reporters insert own reports" on public.esi_content_reports;
create policy "Reporters insert own reports"
  on public.esi_content_reports for insert
  with check (auth.uid() = reporter_user_id);

drop policy if exists "Reporters read own reports" on public.esi_content_reports;
create policy "Reporters read own reports"
  on public.esi_content_reports for select
  using (auth.uid() = reporter_user_id);

alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_kind_check
  check (kind in (
    'like', 'save', 'repost', 'fork', 'message',
    'comment', 'comment_reply', 'comment_like',
    'collab_invite', 'collab_accept', 'process_continue', 'zip_proposed'
  ));
