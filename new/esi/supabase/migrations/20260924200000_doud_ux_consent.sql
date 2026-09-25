-- Doud install-time UX consent. Default is no. Activity for teaching
-- (doud.* and esi.page) is stored only when opted_in is true.
create table if not exists public.doud_ux_consent (
  user_id uuid primary key references auth.users(id) on delete cascade,
  opted_in boolean not null default false,
  decided_at timestamptz not null default now(),
  source text not null default 'install_rhino'
    check (source in (
      'install_rhino',
      'install_illustrator',
      'install_mac',
      'settings',
      'reinstall'
    )),
  host text null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_doud_ux_consent_opted
  on public.doud_ux_consent (opted_in, decided_at desc);

comment on table public.doud_ux_consent is
  'Yes at Doud install: collect Doud and Esi activity to understand experience and teach. No geometry bytes.';

alter table public.doud_ux_consent enable row level security;

drop policy if exists "Users read own doud ux consent" on public.doud_ux_consent;
create policy "Users read own doud ux consent"
  on public.doud_ux_consent for select
  using (auth.uid() = user_id);

drop policy if exists "Users write own doud ux consent" on public.doud_ux_consent;
create policy "Users write own doud ux consent"
  on public.doud_ux_consent for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own doud ux consent" on public.doud_ux_consent;
create policy "Users update own doud ux consent"
  on public.doud_ux_consent for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
