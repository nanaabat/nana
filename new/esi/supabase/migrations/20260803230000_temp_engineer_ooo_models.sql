-- Track OOO models access for temporary engineers (checklist + engineer portal).

alter table public.temporary_engineer_access
  add column if not exists ooo_models_granted_at timestamptz;
