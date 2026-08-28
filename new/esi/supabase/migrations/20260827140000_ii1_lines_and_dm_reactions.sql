-- II.I Line: shippable short text posts (profile Lines tab) + DM message reactions.
-- Shipped Lines stay off the main photo/process feed.

create table if not exists public.esi_ii1_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  expiry_mode text not null
    check (expiry_mode in ('24h', 'until_archived')),
  expires_at timestamptz null,
  archived_at timestamptz null,
  visibility text not null default 'public'
    check (visibility in ('public', 'followers')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_ii1_lines_body_len
    check (char_length(body) > 0 and char_length(body) <= 280),
  constraint esi_ii1_lines_24h_expires
    check (
      (expiry_mode = '24h' and expires_at is not null)
      or (expiry_mode = 'until_archived' and expires_at is null)
    )
);

create index if not exists esi_ii1_lines_user_created_idx
  on public.esi_ii1_lines (user_id, created_at desc);

create index if not exists esi_ii1_lines_active_idx
  on public.esi_ii1_lines (user_id, created_at desc)
  where archived_at is null;

alter table public.esi_ii1_lines enable row level security;

drop policy if exists esi_ii1_lines_select_own on public.esi_ii1_lines;
create policy esi_ii1_lines_select_own on public.esi_ii1_lines
  for select using (auth.uid() = user_id);

drop policy if exists esi_ii1_lines_select_public on public.esi_ii1_lines;
create policy esi_ii1_lines_select_public on public.esi_ii1_lines
  for select using (
    visibility = 'public'
    and archived_at is null
    and (expires_at is null or expires_at > now())
    and exists (
      select 1 from esi_profiles p
      where p.user_id = esi_ii1_lines.user_id
        and p.onboarding_complete = true
    )
  );

drop policy if exists esi_ii1_lines_select_followers on public.esi_ii1_lines;
create policy esi_ii1_lines_select_followers on public.esi_ii1_lines
  for select using (
    visibility = 'followers'
    and archived_at is null
    and (expires_at is null or expires_at > now())
    and auth.uid() is not null
    and exists (
      select 1 from esi_profiles p
      where p.user_id = esi_ii1_lines.user_id
        and p.onboarding_complete = true
    )
    and exists (
      select 1 from esi_social_edges e
      where e.from_user_id = auth.uid()
        and e.to_user_id = esi_ii1_lines.user_id
        and e.edge_type = 'following'
    )
  );

drop policy if exists esi_ii1_lines_insert_own on public.esi_ii1_lines;
create policy esi_ii1_lines_insert_own on public.esi_ii1_lines
  for insert with check (auth.uid() = user_id);

drop policy if exists esi_ii1_lines_update_own on public.esi_ii1_lines;
create policy esi_ii1_lines_update_own on public.esi_ii1_lines
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists esi_ii1_lines_delete_own on public.esi_ii1_lines;
create policy esi_ii1_lines_delete_own on public.esi_ii1_lines
  for delete using (auth.uid() = user_id);

comment on table public.esi_ii1_lines is
  'II.I shipped Lines: short character-limited text with 24h or until-archived expiry. Public Line feed + profile Lines tab; never Explore main photo/process feed.';

grant select, insert, update, delete on table public.esi_ii1_lines to service_role;
grant select, insert, update, delete on table public.esi_ii1_lines to authenticated;

-- Reactions on private Line (DM) thread messages
create table if not exists public.esi_dm_message_reactions (
  message_id uuid not null references public.esi_dm_messages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji),
  constraint esi_dm_reaction_emoji_len
    check (char_length(emoji) >= 1 and char_length(emoji) <= 16)
);

create index if not exists esi_dm_message_reactions_message_idx
  on public.esi_dm_message_reactions (message_id, created_at asc);

alter table public.esi_dm_message_reactions enable row level security;

drop policy if exists esi_dm_reactions_select_participant on public.esi_dm_message_reactions;
create policy esi_dm_reactions_select_participant on public.esi_dm_message_reactions
  for select using (
    exists (
      select 1
      from public.esi_dm_messages m
      join public.esi_dm_threads t on t.id = m.thread_id
      where m.id = message_id
        and (t.user_a = auth.uid() or t.user_b = auth.uid())
    )
  );

drop policy if exists esi_dm_reactions_insert_participant on public.esi_dm_message_reactions;
create policy esi_dm_reactions_insert_participant on public.esi_dm_message_reactions
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.esi_dm_messages m
      join public.esi_dm_threads t on t.id = m.thread_id
      where m.id = message_id
        and (t.user_a = auth.uid() or t.user_b = auth.uid())
    )
  );

drop policy if exists esi_dm_reactions_delete_own on public.esi_dm_message_reactions;
create policy esi_dm_reactions_delete_own on public.esi_dm_message_reactions
  for delete using (auth.uid() = user_id);

comment on table public.esi_dm_message_reactions is
  'Emoji reactions on II.I Line (DM) messages; participants only.';

grant select, insert, update, delete on table public.esi_dm_message_reactions to service_role;
grant select, insert, delete on table public.esi_dm_message_reactions to authenticated;

notify pgrst, 'reload schema';
