-- Vous pile: drop Fashion and Sports / Sports Car from live worlds.
-- Remap legacy rows into Entertainment so discovery stays clean.

comment on column public.projects.vault_world is
  'Vous world: entertainment | engineering | robotics | gaming.';

update public.projects
set vault_world = 'entertainment'
where vault_world in ('fashion', 'sports', 'sports_car');

alter table public.projects drop constraint if exists projects_vault_world_check;

alter table public.projects
  add constraint projects_vault_world_check
  check (
    vault_world is null
    or vault_world in (
      'entertainment',
      'engineering',
      'robotics',
      'gaming',
      'industrial'
    )
  );
