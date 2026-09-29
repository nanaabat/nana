-- Monthly on-demand spending cap per profile.
-- disabled: no usage past included Mnems.
-- 10 | 25 | 50 | 100: dollar cap for the month.
-- unlimited: on-demand stays on.
-- No mesh bytes.

create table if not exists public.esi_on_demand_limits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  monthly_limit text not null default 'disabled',
  updated_at timestamptz not null default now(),
  constraint esi_on_demand_limits_monthly_limit_check
    check (monthly_limit in ('disabled', '10', '25', '50', '100', 'unlimited'))
);

alter table public.esi_on_demand_limits enable row level security;

drop policy if exists esi_on_demand_limits_own on public.esi_on_demand_limits;
create policy esi_on_demand_limits_own
  on public.esi_on_demand_limits
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on table public.esi_on_demand_limits to service_role;
grant select, insert, update, delete on table public.esi_on_demand_limits to authenticated;

drop policy if exists esi_on_demand_limits_service_all on public.esi_on_demand_limits;
create policy esi_on_demand_limits_service_all
  on public.esi_on_demand_limits
  for all
  to service_role
  using (true)
  with check (true);

comment on table public.esi_on_demand_limits is
  'On-demand monthly cap. Writes go through the signed-in account spending API.';

notify pgrst, 'reload schema';
