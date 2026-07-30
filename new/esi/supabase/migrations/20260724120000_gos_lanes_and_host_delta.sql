-- GOS G4: lanes + vault-member ACL on moments
-- GOS G5: host_delta mode (Mode A) alongside sheet_file (Mode B)

alter table public.gos_moments
  add column if not exists lane_key text;

update public.gos_moments
set lane_key = 'main'
where lane_key is null or trim(lane_key) = '';

alter table public.gos_moments
  alter column lane_key set default 'main';

alter table public.gos_moments
  alter column lane_key set not null;

alter table public.gos_moments
  drop constraint if exists gos_moments_lane_key_check;

alter table public.gos_moments
  add constraint gos_moments_lane_key_check
  check (
    char_length(trim(lane_key)) > 0
    and char_length(lane_key) <= 128
  );

alter table public.gos_moments
  drop constraint if exists gos_moments_mode_check;

alter table public.gos_moments
  add constraint gos_moments_mode_check
  check (mode in ('sheet_file', 'host_delta'));

create index if not exists idx_gos_moments_vault_sheet_lane_created
  on public.gos_moments (vault_id, sheet_key, lane_key, created_at desc);

create index if not exists idx_gos_moments_vault_sheet_lane_parent
  on public.gos_moments (vault_id, sheet_key, lane_key, parent_moment_id);

-- Vault members (owner or collaborator) can read moments; only creator inserts/deletes own rows.
drop policy if exists "Users can read own gos_moments" on public.gos_moments;
drop policy if exists "Vault members can read gos_moments" on public.gos_moments;

create policy "Vault members can read gos_moments"
  on public.gos_moments for select
  using (
    auth.uid() = created_by
    or exists (
      select 1 from public.projects p
      where p.id = vault_id and p.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.project_collaborators c
      where c.project_id = vault_id and c.user_id = auth.uid()
    )
  );

comment on column public.gos_moments.lane_key is
  'Design lane tip key. Default main. Concurrent Seals may land on concurrent-* lanes.';

comment on column public.gos_moments.mode is
  'sheet_file = Mode B any CAD binary; host_delta = Mode A host geometry pieces.';
