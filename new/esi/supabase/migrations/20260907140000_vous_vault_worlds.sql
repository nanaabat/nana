-- Vous worlds: expand vault_world check beyond legacy entertainment/fashion/industrial/engineering.
-- Applied on AWS via scripts/apply-aws-vous-worlds-migration.mjs

comment on column public.projects.vault_world is
  'Vous world: entertainment | fashion | engineering | robotics | sports_car | gaming.';

alter table public.projects drop constraint if exists projects_vault_world_check;

alter table public.projects
  add constraint projects_vault_world_check
  check (
    vault_world is null
    or vault_world in (
      'entertainment',
      'fashion',
      'engineering',
      'robotics',
      'sports_car',
      'gaming',
      'industrial'
    )
  );

-- Remap legacy industrial into engineering for discovery.
update public.projects
set vault_world = 'engineering'
where vault_world = 'industrial';
