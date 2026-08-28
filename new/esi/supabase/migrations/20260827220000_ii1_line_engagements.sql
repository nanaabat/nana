-- Line engagement: loves, OMG, reposts, quote reposts, view counts.

alter table public.esi_ii1_lines
  add column if not exists quote_to_line_id uuid null
    references public.esi_ii1_lines (id) on delete set null,
  add column if not exists view_count bigint not null default 0;

create index if not exists esi_ii1_lines_quote_to_idx
  on public.esi_ii1_lines (quote_to_line_id)
  where quote_to_line_id is not null;

create table if not exists public.esi_ii1_line_loves (
  line_id uuid not null references public.esi_ii1_lines (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (line_id, user_id)
);

create table if not exists public.esi_ii1_line_omg (
  line_id uuid not null references public.esi_ii1_lines (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (line_id, user_id)
);

create table if not exists public.esi_ii1_line_reposts (
  line_id uuid not null references public.esi_ii1_lines (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (line_id, user_id)
);

create index if not exists esi_ii1_line_loves_line_idx on public.esi_ii1_line_loves (line_id);
create index if not exists esi_ii1_line_omg_line_idx on public.esi_ii1_line_omg (line_id);
create index if not exists esi_ii1_line_reposts_line_idx on public.esi_ii1_line_reposts (line_id);

alter table public.esi_ii1_line_loves enable row level security;
alter table public.esi_ii1_line_omg enable row level security;
alter table public.esi_ii1_line_reposts enable row level security;

drop policy if exists esi_line_loves_select on public.esi_ii1_line_loves;
create policy esi_line_loves_select on public.esi_ii1_line_loves for select using (true);
drop policy if exists esi_line_loves_insert_own on public.esi_ii1_line_loves;
create policy esi_line_loves_insert_own on public.esi_ii1_line_loves
  for insert with check (auth.uid() = user_id);
drop policy if exists esi_line_loves_delete_own on public.esi_ii1_line_loves;
create policy esi_line_loves_delete_own on public.esi_ii1_line_loves
  for delete using (auth.uid() = user_id);

drop policy if exists esi_line_omg_select on public.esi_ii1_line_omg;
create policy esi_line_omg_select on public.esi_ii1_line_omg for select using (true);
drop policy if exists esi_line_omg_insert_own on public.esi_ii1_line_omg;
create policy esi_line_omg_insert_own on public.esi_ii1_line_omg
  for insert with check (auth.uid() = user_id);
drop policy if exists esi_line_omg_delete_own on public.esi_ii1_line_omg;
create policy esi_line_omg_delete_own on public.esi_ii1_line_omg
  for delete using (auth.uid() = user_id);

drop policy if exists esi_line_reposts_select on public.esi_ii1_line_reposts;
create policy esi_line_reposts_select on public.esi_ii1_line_reposts for select using (true);
drop policy if exists esi_line_reposts_insert_own on public.esi_ii1_line_reposts;
create policy esi_line_reposts_insert_own on public.esi_ii1_line_reposts
  for insert with check (auth.uid() = user_id);
drop policy if exists esi_line_reposts_delete_own on public.esi_ii1_line_reposts;
create policy esi_line_reposts_delete_own on public.esi_ii1_line_reposts
  for delete using (auth.uid() = user_id);

grant select, insert, delete on public.esi_ii1_line_loves to authenticated, service_role;
grant select, insert, delete on public.esi_ii1_line_omg to authenticated, service_role;
grant select, insert, delete on public.esi_ii1_line_reposts to authenticated, service_role;

comment on column public.esi_ii1_lines.quote_to_line_id is
  'Quote repost: new Line with commentary above the quoted Line card.';
comment on column public.esi_ii1_lines.view_count is
  'Approximate read count for Line stats footer.';

notify pgrst, 'reload schema';
