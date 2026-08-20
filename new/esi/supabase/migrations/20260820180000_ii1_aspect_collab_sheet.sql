-- II.I create: stored frame ratio, Instagram-style post collaborators, CAD sheet pointer.

alter table public.esi_profile_moments
  add column if not exists aspect text not null default 'portrait';

comment on column public.esi_profile_moments.aspect is
  'Feed frame id. UI shows ratios only: portrait=4:5, landscape=16:9, story=9:16, plus 1:1, 1.43:1, 1.90:1, 2.39:1.';

alter table public.esi_profile_moments
  add column if not exists cad_sheet_key text;

comment on column public.esi_profile_moments.cad_sheet_key is
  'Optional sheet filename on the linked vault. Fork copies vault history plus this sheet.';

alter table public.esi_moment_collab_invites
  drop constraint if exists esi_moment_collab_invites_invite_mode_check;

alter table public.esi_moment_collab_invites
  add constraint esi_moment_collab_invites_invite_mode_check
  check (invite_mode in ('remake', 'lane', 'collaborator'));
