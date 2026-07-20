-- Social engagement notifications + target_id indexes for public counts

create index if not exists esi_profile_likes_target_idx
  on esi_profile_likes (target_id, created_at desc);

create index if not exists esi_profile_saves_target_idx
  on esi_profile_saves (target_id, created_at desc);

create index if not exists esi_profile_reposts_target_idx
  on esi_profile_reposts (target_id, created_at desc);

create table if not exists esi_social_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('like', 'save', 'repost', 'fork')),
  target_id text not null,
  target_kind text not null default 'moment' check (target_kind in ('moment', 'project')),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint esi_social_notifications_distinct_actor unique (recipient_id, actor_id, kind, target_id)
);

create index if not exists esi_social_notifications_recipient_idx
  on esi_social_notifications (recipient_id, created_at desc);

create index if not exists esi_social_notifications_unread_idx
  on esi_social_notifications (recipient_id, read_at)
  where read_at is null;

alter table esi_social_notifications enable row level security;

drop policy if exists esi_social_notifications_select_recipient on esi_social_notifications;
create policy esi_social_notifications_select_recipient on esi_social_notifications
  for select using (auth.uid() = recipient_id);

drop policy if exists esi_social_notifications_update_recipient on esi_social_notifications;
create policy esi_social_notifications_update_recipient on esi_social_notifications
  for update using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

comment on table esi_social_notifications is
  'Inbound II.I engagement alerts (like, save, repost, fork) for post and vault owners.';