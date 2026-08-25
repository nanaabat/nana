-- Media post forks: link child to source moment. Private visibility = draft until publish.

alter table public.esi_profile_moments
  add column if not exists fork_parent_moment_id uuid references public.esi_profile_moments (id) on delete set null;

create index if not exists esi_profile_moments_fork_parent_idx
  on public.esi_profile_moments (fork_parent_moment_id)
  where fork_parent_moment_id is not null;

comment on column public.esi_profile_moments.fork_parent_moment_id is
  'Source moment when this row is a media fork. Private visibility means draft until the owner posts.';
