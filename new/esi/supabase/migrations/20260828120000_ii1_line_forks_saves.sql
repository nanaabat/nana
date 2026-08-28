-- Line forks (branch to your ladder) and saves (bookmarks).

alter table public.esi_ii1_lines
  add column if not exists fork_from_line_id uuid null
    references public.esi_ii1_lines (id) on delete set null;

create index if not exists esi_ii1_lines_fork_from_idx
  on public.esi_ii1_lines (fork_from_line_id)
  where fork_from_line_id is not null;

comment on column public.esi_ii1_lines.fork_from_line_id is
  'Source Line when this row is a fork (new root on the forker ladder, not a seal in the chain).';

create table if not exists public.esi_ii1_line_saves (
  line_id uuid not null references public.esi_ii1_lines (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (line_id, user_id)
);

create index if not exists esi_ii1_line_saves_user_idx
  on public.esi_ii1_line_saves (user_id, created_at desc);

alter table public.esi_ii1_line_saves enable row level security;

drop policy if exists esi_ii1_line_saves_owner_all on public.esi_ii1_line_saves;
create policy esi_ii1_line_saves_owner_all on public.esi_ii1_line_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, delete on table public.esi_ii1_line_saves to authenticated;
grant select, insert, delete on table public.esi_ii1_line_saves to service_role;

comment on table public.esi_ii1_line_saves is
  'Viewer bookmarks on shipped Lines (separate from post saves in esi_profile_saves).';

notify pgrst, 'reload schema';
