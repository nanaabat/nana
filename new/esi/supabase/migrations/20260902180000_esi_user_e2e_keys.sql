-- E2E identity public keys for direct Chains (private keys stay in the browser).

create table if not exists public.esi_user_e2e_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  public_jwk jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.esi_user_e2e_keys enable row level security;

drop policy if exists esi_user_e2e_keys_select_authenticated on public.esi_user_e2e_keys;
create policy esi_user_e2e_keys_select_authenticated on public.esi_user_e2e_keys
  for select to authenticated
  using (true);

drop policy if exists esi_user_e2e_keys_upsert_own on public.esi_user_e2e_keys;
create policy esi_user_e2e_keys_upsert_own on public.esi_user_e2e_keys
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists esi_user_e2e_keys_update_own on public.esi_user_e2e_keys;
create policy esi_user_e2e_keys_update_own on public.esi_user_e2e_keys
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

comment on table public.esi_user_e2e_keys is
  'ECDH P-256 public keys for client E2E direct Chains. Private keys never leave the device.';
