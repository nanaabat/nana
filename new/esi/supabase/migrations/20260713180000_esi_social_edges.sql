-- II.I social graph: directed edges (following + stance: friend|hater|lover)

create table if not exists esi_social_edges (
  from_user_id uuid not null references auth.users (id) on delete cascade,
  to_user_id uuid not null references auth.users (id) on delete cascade,
  edge_type text not null check (edge_type in ('following', 'friend', 'hater', 'lover')),
  created_at timestamptz not null default now(),
  primary key (from_user_id, to_user_id, edge_type),
  check (from_user_id <> to_user_id)
);

create index if not exists esi_social_edges_to_type_idx
  on esi_social_edges (to_user_id, edge_type, created_at desc);

create index if not exists esi_social_edges_from_type_idx
  on esi_social_edges (from_user_id, edge_type, created_at desc);

-- At most one stance (friend / hater / lover) from A → B
create unique index if not exists esi_social_edges_one_stance_idx
  on esi_social_edges (from_user_id, to_user_id)
  where edge_type in ('friend', 'hater', 'lover');

alter table esi_social_edges enable row level security;

drop policy if exists esi_social_edges_select_own on esi_social_edges;
create policy esi_social_edges_select_own on esi_social_edges
  for select using (auth.uid() = from_user_id);

drop policy if exists esi_social_edges_insert_own on esi_social_edges;
create policy esi_social_edges_insert_own on esi_social_edges
  for insert with check (auth.uid() = from_user_id);

drop policy if exists esi_social_edges_delete_own on esi_social_edges;
create policy esi_social_edges_delete_own on esi_social_edges
  for delete using (auth.uid() = from_user_id);

comment on table esi_social_edges is
  'Directed social edges. Counts for friend/hater/lover are public; member lists are private. Following lists may expose handles.';
