-- II.I process comments: threaded replies, likes, author pin (Instagram / Threads style)

create table if not exists esi_moment_comments (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references esi_profile_moments (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  parent_id uuid references esi_moment_comments (id) on delete cascade,
  body text not null,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_moment_comments_body_len
    check (char_length(body) > 0 and char_length(body) <= 1000)
);

create index if not exists esi_moment_comments_moment_idx
  on esi_moment_comments (moment_id, created_at asc);

create index if not exists esi_moment_comments_parent_idx
  on esi_moment_comments (parent_id, created_at asc)
  where parent_id is not null;

create index if not exists esi_moment_comments_author_idx
  on esi_moment_comments (author_id, created_at desc);

-- At most one pinned root comment per moment (replies cannot be pinned).
create unique index if not exists esi_moment_comments_one_pin_per_moment
  on esi_moment_comments (moment_id)
  where pinned = true and parent_id is null;

alter table esi_moment_comments enable row level security;

drop policy if exists esi_moment_comments_select_public on esi_moment_comments;
create policy esi_moment_comments_select_public on esi_moment_comments
  for select using (true);

drop policy if exists esi_moment_comments_insert_own on esi_moment_comments;
create policy esi_moment_comments_insert_own on esi_moment_comments
  for insert with check (auth.uid() = author_id);

drop policy if exists esi_moment_comments_update_own on esi_moment_comments;
create policy esi_moment_comments_update_own on esi_moment_comments
  for update using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

drop policy if exists esi_moment_comments_delete_own on esi_moment_comments;
create policy esi_moment_comments_delete_own on esi_moment_comments
  for delete using (auth.uid() = author_id);

create table if not exists esi_moment_comment_likes (
  user_id uuid not null references auth.users (id) on delete cascade,
  comment_id uuid not null references esi_moment_comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);

create index if not exists esi_moment_comment_likes_comment_idx
  on esi_moment_comment_likes (comment_id, created_at desc);

alter table esi_moment_comment_likes enable row level security;

drop policy if exists esi_moment_comment_likes_select on esi_moment_comment_likes;
create policy esi_moment_comment_likes_select on esi_moment_comment_likes
  for select using (true);

drop policy if exists esi_moment_comment_likes_owner_all on esi_moment_comment_likes;
create policy esi_moment_comment_likes_owner_all on esi_moment_comment_likes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Activity: comment + reply + comment like
alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_kind_check
  check (kind in (
    'like', 'save', 'repost', 'fork', 'message',
    'comment', 'comment_reply', 'comment_like'
  ));

alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_target_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_target_kind_check
  check (target_kind in ('moment', 'project', 'dm_thread', 'comment'));

comment on table esi_moment_comments is
  'Threaded comments on II.I process moments. parent_id = reply; pinned = author highlight.';

comment on table esi_moment_comment_likes is
  'Likes on moment comments.';

