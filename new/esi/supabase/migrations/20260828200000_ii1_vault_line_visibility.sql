-- Vault Seal Lines: visibility `vault` is owner + collaborators only (not public
-- unless the vault itself is public). Activity kind `line` deep-links to Line lane.

alter table public.esi_ii1_lines
  drop constraint if exists esi_ii1_lines_visibility_check;

alter table public.esi_ii1_lines
  add constraint esi_ii1_lines_visibility_check
  check (visibility in ('public', 'followers', 'vault'));

comment on column public.esi_ii1_lines.visibility is
  'public: Line lane everyone. followers: accounts that follow the author. vault: vault owner + collaborators (work ref in body).';

alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_kind_check
  check (kind in (
    'like', 'save', 'repost', 'fork', 'message',
    'comment', 'comment_reply', 'comment_like',
    'collab_invite', 'collab_accept', 'process_continue', 'zip_proposed',
    'tag', 'line'
  ));

alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_target_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_target_kind_check
  check (target_kind in ('moment', 'project', 'dm_thread', 'comment', 'line'));
