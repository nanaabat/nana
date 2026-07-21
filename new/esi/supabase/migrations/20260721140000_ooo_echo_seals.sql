-- Echo Seal: first-class milestone on a tip (not only [seal] moment labels).
-- See ooo/docs/decisions/018-echo-seal-object.md

create table if not exists public.ooo_echo_seals (
  id uuid primary key default gen_random_uuid(),
  vault_id text not null,
  tip_record_id text not null,
  timeline_id text not null default 'tl_main',
  sheet_id text,
  sheet_path text,
  name text not null,
  kind text not null default 'manual'
    check (kind in ('manual', 'crash', 'nudge', 'session', 'review')),
  promise text not null default 'named_tip'
    check (promise in ('named_tip', 'last_synced_tip', 'viewport_unknown')),
  span_from_record_id text,
  span_to_record_id text not null,
  pin_requested boolean not null default true,
  pin_status text not null default 'requested'
    check (pin_status in ('requested', 'core_pinned', 'esi_only', 'failed')),
  core_marker_id text,
  note text,
  actor text,
  owner_id uuid references auth.users(id) on delete set null,
  dismissed_at timestamptz,
  promoted_from_kind text,
  sealed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.ooo_echo_seals is
  'Echo Seal product object: named tip + span + kind + pin intent. Mist Checkpoint stays separate.';

create unique index if not exists ooo_echo_seals_active_tip_uidx
  on public.ooo_echo_seals (vault_id, tip_record_id)
  where dismissed_at is null;

create index if not exists idx_ooo_echo_seals_vault_sealed
  on public.ooo_echo_seals (vault_id, sealed_at desc);

create index if not exists idx_ooo_echo_seals_owner
  on public.ooo_echo_seals (owner_id, sealed_at desc);

create index if not exists idx_ooo_echo_seals_sheet
  on public.ooo_echo_seals (vault_id, sheet_id, sealed_at desc);

alter table public.ooo_echo_seals enable row level security;

drop policy if exists "Read echo seals for linked vaults" on public.ooo_echo_seals;
create policy "Read echo seals for linked vaults"
  on public.ooo_echo_seals for select
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_echo_seals.vault_id and v.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.ooo_vault_links v
      join public.project_collaborators c on c.project_id = v.esi_project_id
      where v.vault_id = ooo_echo_seals.vault_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Insert echo seals for linked vaults" on public.ooo_echo_seals;
create policy "Insert echo seals for linked vaults"
  on public.ooo_echo_seals for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_echo_seals.vault_id and v.owner_id = auth.uid()
    )
  );

drop policy if exists "Update echo seals for linked vaults" on public.ooo_echo_seals;
create policy "Update echo seals for linked vaults"
  on public.ooo_echo_seals for update
  using (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_echo_seals.vault_id and v.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.ooo_vault_links v
      where v.vault_id = ooo_echo_seals.vault_id and v.owner_id = auth.uid()
    )
  );
