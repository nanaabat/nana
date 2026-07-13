-- Ops todo feed: env MVP rows, source refs, calendar sync (ops_block bookings).

alter table public.esi_ops_todos
  add column if not exists host_env text,
  add column if not exists mvp_group_id uuid,
  add column if not exists source text not null default 'manual',
  add column if not exists source_ref text,
  add column if not exists calendar_booking_id uuid,
  add column if not exists starts_at timestamptz;

alter table public.esi_ops_todos
  drop constraint if exists esi_ops_todos_host_env_check;

alter table public.esi_ops_todos
  add constraint esi_ops_todos_host_env_check
  check (host_env is null or host_env in ('esi_test', 'p4x2q8', 'tryesi'));

alter table public.esi_ops_todos
  drop constraint if exists esi_ops_todos_source_check;

alter table public.esi_ops_todos
  add constraint esi_ops_todos_source_check
  check (source in ('manual', 'calendar', 'agent', 'issue_care'));

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'esi_ops_todos_calendar_booking_fkey'
  ) then
    alter table public.esi_ops_todos
      add constraint esi_ops_todos_calendar_booking_fkey
      foreign key (calendar_booking_id)
      references public.beta_intro_bookings (id)
      on delete set null;
  end if;
exception
  when undefined_table then
    null;
end $$;

create unique index if not exists idx_esi_ops_todos_source_ref
  on public.esi_ops_todos (source, source_ref)
  where source_ref is not null;

create index if not exists idx_esi_ops_todos_mvp_group
  on public.esi_ops_todos (mvp_group_id)
  where mvp_group_id is not null;

create index if not exists idx_esi_ops_todos_host_env
  on public.esi_ops_todos (host_env)
  where host_env is not null;

-- Allow internal ops blocks on the in-house calendar.
alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_kind_check;

alter table public.beta_intro_bookings
  add constraint beta_intro_bookings_kind_check
  check (booking_kind in (
    'intro',
    'office',
    'careers_interview',
    'head_lead_screen',
    'sales_demo',
    'ops_block'
  ));
