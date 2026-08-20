-- II.I tags: people credited on a process post (not extra T lanes).

create table if not exists esi_moment_tags (
  moment_id uuid not null references esi_profile_moments (id) on delete cascade,
  tagged_user_id uuid not null references auth.users (id) on delete cascade,
  tagged_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (moment_id, tagged_user_id)
);

create index if not exists esi_moment_tags_tagged_idx
  on esi_moment_tags (tagged_user_id, created_at desc);

alter table esi_moment_tags enable row level security;

drop policy if exists esi_moment_tags_select_public on esi_moment_tags;
create policy esi_moment_tags_select_public on esi_moment_tags
  for select using (true);

drop policy if exists esi_moment_tags_insert_own on esi_moment_tags;
create policy esi_moment_tags_insert_own on esi_moment_tags
  for insert with check (auth.uid() = tagged_by);

drop policy if exists esi_moment_tags_delete_own on esi_moment_tags;
create policy esi_moment_tags_delete_own on esi_moment_tags
  for delete using (auth.uid() = tagged_by);

alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_kind_check
  check (kind in (
    'like', 'save', 'repost', 'fork', 'message',
    'comment', 'comment_reply', 'comment_like',
    'collab_invite', 'collab_accept', 'process_continue', 'zip_proposed',
    'tag'
  ));

comment on table esi_moment_tags is
  'People tagged on an II.I post. Credits, not process lanes.';
