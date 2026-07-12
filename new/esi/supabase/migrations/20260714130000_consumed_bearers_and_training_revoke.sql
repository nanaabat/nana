-- One-time bearer consumption + revoke training / provenance PostgREST access.
-- Apply in Supabase SQL Editor (prod + esi-test). Vercel does not run migrations.

create table if not exists public.esi_consumed_bearer_tokens (
  token_hash text primary key,
  purpose text not null,
  consumed_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists idx_esi_consumed_bearer_expires
  on public.esi_consumed_bearer_tokens (expires_at);

alter table public.esi_consumed_bearer_tokens enable row level security;

revoke all on table public.esi_consumed_bearer_tokens from anon, authenticated;
grant select, insert, delete on table public.esi_consumed_bearer_tokens to service_role;

-- Training / provenance: schema exists; no app ingest yet. Harden PostgREST surface.
do $$
declare
  t text;
  tables text[] := array[
    'training_consent',
    'training_dataset_items',
    'provenance_events'
  ];
begin
  foreach t in array tables
  loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on table public.%I from anon, authenticated', t);
      execute format(
        'grant select, insert, update, delete on table public.%I to service_role',
        t
      );
    end if;
  end loop;
end $$;

-- Block client inserts into training dataset until an explicit ingest path ships.
drop policy if exists "Users can insert training dataset items" on public.training_dataset_items;
drop policy if exists "Users can write own training dataset items" on public.training_dataset_items;
