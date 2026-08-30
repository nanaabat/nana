-- Chains inbox folders, group chains, pins, and swipe-to-reply columns.

alter table public.esi_dm_threads
  add column if not exists initiated_by uuid references auth.users (id) on delete set null;

alter table public.esi_dm_threads
  add column if not exists a_status text not null default 'accepted';

alter table public.esi_dm_threads
  add column if not exists b_status text not null default 'accepted';

alter table public.esi_dm_threads
  drop constraint if exists esi_dm_threads_a_status_check;
alter table public.esi_dm_threads
  add constraint esi_dm_threads_a_status_check
  check (a_status in ('accepted', 'pending', 'hidden'));

alter table public.esi_dm_threads
  drop constraint if exists esi_dm_threads_b_status_check;
alter table public.esi_dm_threads
  add constraint esi_dm_threads_b_status_check
  check (b_status in ('accepted', 'pending', 'hidden'));

alter table public.esi_dm_messages
  add column if not exists reply_to_message_id uuid references public.esi_dm_messages (id) on delete set null;

create index if not exists esi_dm_messages_reply_to_idx
  on public.esi_dm_messages (reply_to_message_id)
  where reply_to_message_id is not null;

alter table public.vault_chat_messages
  add column if not exists reply_to_message_id uuid references public.vault_chat_messages (id) on delete set null;

create table if not exists public.esi_chain_pins (
  user_id uuid not null references auth.users (id) on delete cascade,
  thread_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, thread_id)
);

alter table public.esi_chain_pins enable row level security;

drop policy if exists esi_chain_pins_select_own on public.esi_chain_pins;
create policy esi_chain_pins_select_own on public.esi_chain_pins
  for select using (auth.uid() = user_id);

drop policy if exists esi_chain_pins_insert_own on public.esi_chain_pins;
create policy esi_chain_pins_insert_own on public.esi_chain_pins
  for insert with check (auth.uid() = user_id);

drop policy if exists esi_chain_pins_delete_own on public.esi_chain_pins;
create policy esi_chain_pins_delete_own on public.esi_chain_pins
  for delete using (auth.uid() = user_id);

create table if not exists public.esi_group_chains (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_group_chains_name_len
    check (char_length(name) > 0 and char_length(name) <= 80)
);

alter table public.esi_group_chains enable row level security;

create table if not exists public.esi_group_chain_members (
  chain_id uuid not null references public.esi_group_chains (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('accepted', 'pending', 'hidden')),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (chain_id, user_id)
);

create index if not exists esi_group_chain_members_user_idx
  on public.esi_group_chain_members (user_id, status);

alter table public.esi_group_chain_members enable row level security;

create table if not exists public.esi_group_chain_messages (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid not null references public.esi_group_chains (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  reply_to_message_id uuid references public.esi_group_chain_messages (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint esi_group_chain_messages_body_len
    check (char_length(body) > 0 and char_length(body) <= 16000)
);

create index if not exists esi_group_chain_messages_chain_idx
  on public.esi_group_chain_messages (chain_id, created_at asc);

alter table public.esi_group_chain_messages enable row level security;

drop policy if exists esi_group_chains_select_member on public.esi_group_chains;
create policy esi_group_chains_select_member on public.esi_group_chains
  for select using (
    exists (
      select 1 from public.esi_group_chain_members m
      where m.chain_id = id and m.user_id = auth.uid()
    )
  );

drop policy if exists esi_group_chain_members_select_member on public.esi_group_chain_members;
create policy esi_group_chain_members_select_member on public.esi_group_chain_members
  for select using (
    exists (
      select 1 from public.esi_group_chain_members m
      where m.chain_id = esi_group_chain_members.chain_id and m.user_id = auth.uid()
    )
  );

drop policy if exists esi_group_chain_members_insert_self on public.esi_group_chain_members;
create policy esi_group_chain_members_insert_self on public.esi_group_chain_members
  for insert with check (auth.uid() = user_id or auth.uid() = invited_by);

drop policy if exists esi_group_chain_members_update_self on public.esi_group_chain_members;
create policy esi_group_chain_members_update_self on public.esi_group_chain_members
  for update using (auth.uid() = user_id);

drop policy if exists esi_group_chain_messages_select_member on public.esi_group_chain_messages;
create policy esi_group_chain_messages_select_member on public.esi_group_chain_messages
  for select using (
    exists (
      select 1 from public.esi_group_chain_members m
      where m.chain_id = esi_group_chain_messages.chain_id and m.user_id = auth.uid()
    )
  );

drop policy if exists esi_group_chain_messages_insert_accepted on public.esi_group_chain_messages;
create policy esi_group_chain_messages_insert_accepted on public.esi_group_chain_messages
  for insert with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.esi_group_chain_members m
      where m.chain_id = esi_group_chain_messages.chain_id
        and m.user_id = auth.uid()
        and m.status = 'accepted'
    )
  );

comment on table public.esi_group_chains is
  'User-created group chains. Bodies use the same AES envelope as DMs via server APIs.';

alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_target_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_target_kind_check
  check (target_kind in (
    'moment', 'project', 'dm_thread', 'comment', 'line',
    'chain_request', 'group_chain', 'lounge', 'beta'
  ));
