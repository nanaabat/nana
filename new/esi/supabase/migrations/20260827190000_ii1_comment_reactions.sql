-- Emoji reactions on II.I moment comments (same set as Line DM reactions).

create table if not exists public.esi_moment_comment_reactions (
  comment_id uuid not null references public.esi_moment_comments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id, emoji),
  constraint esi_moment_comment_reaction_emoji_len
    check (char_length(emoji) >= 1 and char_length(emoji) <= 16)
);

create index if not exists esi_moment_comment_reactions_comment_idx
  on public.esi_moment_comment_reactions (comment_id, created_at asc);

alter table public.esi_moment_comment_reactions enable row level security;

drop policy if exists esi_comment_reactions_select on public.esi_moment_comment_reactions;
create policy esi_comment_reactions_select on public.esi_moment_comment_reactions
  for select using (true);

drop policy if exists esi_comment_reactions_insert_own on public.esi_moment_comment_reactions;
create policy esi_comment_reactions_insert_own on public.esi_moment_comment_reactions
  for insert with check (auth.uid() = user_id);

drop policy if exists esi_comment_reactions_delete_own on public.esi_moment_comment_reactions;
create policy esi_comment_reactions_delete_own on public.esi_moment_comment_reactions
  for delete using (auth.uid() = user_id);

grant select, insert, update, delete on table public.esi_moment_comment_reactions to service_role;
grant select, insert, delete on table public.esi_moment_comment_reactions to authenticated;

notify pgrst, 'reload schema';
