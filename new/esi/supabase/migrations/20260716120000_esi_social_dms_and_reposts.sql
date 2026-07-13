-- Platform DMs (handle-based, not beta-email) + II.I reposts

create table if not exists esi_dm_threads (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users (id) on delete cascade,
  user_b uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_dm_users_ordered check (user_a < user_b),
  constraint esi_dm_users_distinct check (user_a <> user_b),
  constraint esi_dm_unique unique (user_a, user_b)
);

create index if not exists esi_dm_threads_user_a_idx on esi_dm_threads (user_a, updated_at desc);
create index if not exists esi_dm_threads_user_b_idx on esi_dm_threads (user_b, updated_at desc);

create table if not exists esi_dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references esi_dm_threads (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint esi_dm_body_len check (char_length(body) > 0 and char_length(body) <= 4000)
);

create index if not exists esi_dm_messages_thread_idx
  on esi_dm_messages (thread_id, created_at asc);

alter table esi_dm_threads enable row level security;
alter table esi_dm_messages enable row level security;

drop policy if exists esi_dm_threads_select_participant on esi_dm_threads;
create policy esi_dm_threads_select_participant on esi_dm_threads
  for select using (auth.uid() = user_a or auth.uid() = user_b);

drop policy if exists esi_dm_threads_insert_participant on esi_dm_threads;
create policy esi_dm_threads_insert_participant on esi_dm_threads
  for insert with check (auth.uid() = user_a or auth.uid() = user_b);

drop policy if exists esi_dm_messages_select_participant on esi_dm_messages;
create policy esi_dm_messages_select_participant on esi_dm_messages
  for select using (
    exists (
      select 1 from esi_dm_threads t
      where t.id = thread_id and (t.user_a = auth.uid() or t.user_b = auth.uid())
    )
  );

drop policy if exists esi_dm_messages_insert_sender on esi_dm_messages;
create policy esi_dm_messages_insert_sender on esi_dm_messages
  for insert with check (
    auth.uid() = sender_id
    and exists (
      select 1 from esi_dm_threads t
      where t.id = thread_id and (t.user_a = auth.uid() or t.user_b = auth.uid())
    )
  );

comment on table esi_dm_threads is
  '1:1 DMs between onboarded profiles; participants only.';

create table if not exists esi_profile_reposts (
  user_id uuid not null references auth.users (id) on delete cascade,
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_id)
);

create index if not exists esi_profile_reposts_target_idx
  on esi_profile_reposts (target_id, created_at desc);

create index if not exists esi_profile_reposts_user_idx
  on esi_profile_reposts (user_id, created_at desc);

alter table esi_profile_reposts enable row level security;

drop policy if exists esi_profile_reposts_select_own on esi_profile_reposts;
create policy esi_profile_reposts_select_own on esi_profile_reposts
  for select using (auth.uid() = user_id);

drop policy if exists esi_profile_reposts_insert_own on esi_profile_reposts;
create policy esi_profile_reposts_insert_own on esi_profile_reposts
  for insert with check (auth.uid() = user_id);

drop policy if exists esi_profile_reposts_delete_own on esi_profile_reposts;
create policy esi_profile_reposts_delete_own on esi_profile_reposts
  for delete using (auth.uid() = user_id);

comment on table esi_profile_reposts is
  'Repost edges: user reshared a public moment (target_id = moment id).';
