-- Line reactions for lounge / team / group rooms (Direct still uses esi_dm_message_reactions).
-- Same Love / OMG / Fork set as DM Line. thread_id keeps rooms from colliding.

create table if not exists public.esi_line_message_reactions (
  thread_id text not null,
  message_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (thread_id, message_id, user_id, emoji),
  constraint esi_line_message_reactions_thread_len
    check (char_length(thread_id) > 0 and char_length(thread_id) <= 200),
  constraint esi_line_message_reactions_message_len
    check (char_length(message_id) > 0 and char_length(message_id) <= 80),
  constraint esi_line_message_reactions_emoji_len
    check (char_length(emoji) > 0 and char_length(emoji) <= 16)
);

create index if not exists esi_line_message_reactions_msg_idx
  on public.esi_line_message_reactions (thread_id, message_id);

alter table public.esi_line_message_reactions enable row level security;

drop policy if exists esi_line_message_reactions_select_own on public.esi_line_message_reactions;
create policy esi_line_message_reactions_select_own on public.esi_line_message_reactions
  for select using (auth.uid() = user_id);

drop policy if exists esi_line_message_reactions_write_own on public.esi_line_message_reactions;
create policy esi_line_message_reactions_write_own on public.esi_line_message_reactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on table public.esi_line_message_reactions to service_role;
grant select, insert, update, delete on table public.esi_line_message_reactions to authenticated;

comment on table public.esi_line_message_reactions is
  'Line reactions on lounge, team, and group chains. Direct DMs stay on esi_dm_message_reactions.';
