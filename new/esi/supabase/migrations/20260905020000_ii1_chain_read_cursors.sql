-- Durable Line Chains read cursors (Primary / Lounge / Team / vault / DMs).
-- Client localStorage alone resets across devices and after SSR hydration gaps.

create table if not exists public.esi_ii1_chain_read_cursors (
  user_id uuid not null references auth.users (id) on delete cascade,
  thread_id text not null,
  last_read_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, thread_id),
  constraint esi_ii1_chain_read_cursors_thread_len
    check (char_length(thread_id) > 0 and char_length(thread_id) <= 200)
);

create index if not exists esi_ii1_chain_read_cursors_user_read_idx
  on public.esi_ii1_chain_read_cursors (user_id, last_read_at desc);

alter table public.esi_ii1_chain_read_cursors enable row level security;

drop policy if exists esi_ii1_chain_read_cursors_select_own on public.esi_ii1_chain_read_cursors;
create policy esi_ii1_chain_read_cursors_select_own on public.esi_ii1_chain_read_cursors
  for select using (auth.uid() = user_id);

drop policy if exists esi_ii1_chain_read_cursors_upsert_own on public.esi_ii1_chain_read_cursors;
create policy esi_ii1_chain_read_cursors_upsert_own on public.esi_ii1_chain_read_cursors
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on table public.esi_ii1_chain_read_cursors to service_role;
grant select, insert, update, delete on table public.esi_ii1_chain_read_cursors to authenticated;

comment on table public.esi_ii1_chain_read_cursors is
  'Per-user last-read stamps for Line Chains (DM, group, lounge, team, vault).';
