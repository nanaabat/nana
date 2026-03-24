-- Per-account OOO module grants. Intersected with deployment ceiling (ESI_OOO_ENABLED_MODULES).
-- No row = use deployment ceiling only.

create table if not exists public.user_ooo_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  modules text[] not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_ooo_entitlements_user on public.user_ooo_entitlements(user_id);

alter table public.user_ooo_entitlements enable row level security;

drop policy if exists "Users can read own user_ooo_entitlements" on public.user_ooo_entitlements;
drop policy if exists "Users can upsert own user_ooo_entitlements" on public.user_ooo_entitlements;
drop policy if exists "Users can delete own user_ooo_entitlements" on public.user_ooo_entitlements;

create policy "Users can read own user_ooo_entitlements"
  on public.user_ooo_entitlements for select
  using (auth.uid() = user_id);

-- Allow account owner to manage their row (Settings / future admin UI).
create policy "Users can insert own user_ooo_entitlements"
  on public.user_ooo_entitlements for insert
  with check (auth.uid() = user_id);

create policy "Users can update own user_ooo_entitlements"
  on public.user_ooo_entitlements for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own user_ooo_entitlements"
  on public.user_ooo_entitlements for delete
  using (auth.uid() = user_id);
