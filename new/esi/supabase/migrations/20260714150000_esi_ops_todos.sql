-- Ops to-do station: cross-team daily tasks (not calendar meetings).

create table if not exists public.esi_ops_todos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null
    check (category in (
      'meetings',
      'operations',
      'engineering',
      'mvp_today',
      'people_testers',
      'issues',
      'other'
    )),
  status text not null default 'todo'
    check (status in ('todo', 'doing', 'done')),
  notes text,
  due_on date,
  sort_order integer not null default 0,
  created_by text,
  updated_by text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint esi_ops_todos_title_len check (char_length(title) between 1 and 300),
  constraint esi_ops_todos_notes_len check (notes is null or char_length(notes) <= 4000),
  constraint esi_ops_todos_created_by_len check (created_by is null or char_length(created_by) <= 200),
  constraint esi_ops_todos_updated_by_len check (updated_by is null or char_length(updated_by) <= 200)
);

create index if not exists idx_esi_ops_todos_status_cat
  on public.esi_ops_todos (status, category, sort_order, created_at desc);

create index if not exists idx_esi_ops_todos_due
  on public.esi_ops_todos (due_on)
  where due_on is not null and status <> 'done';

alter table public.esi_ops_todos enable row level security;

revoke all on table public.esi_ops_todos from anon, authenticated;
grant select, insert, update, delete on table public.esi_ops_todos to service_role;
