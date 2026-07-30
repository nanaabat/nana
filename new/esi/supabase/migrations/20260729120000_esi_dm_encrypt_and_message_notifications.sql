-- Platform DM at-rest ciphertext room + private "message" activity notifications

-- Ciphertext (AES-GCM envelope) is longer than plaintext; app still caps plaintext at 4000.
alter table public.esi_dm_messages
  drop constraint if exists esi_dm_body_len;

alter table public.esi_dm_messages
  add constraint esi_dm_body_len
  check (char_length(body) > 0 and char_length(body) <= 16000);

comment on column public.esi_dm_messages.body is
  'Message body. New writes may be AES-256-GCM envelope (enc:v1:…). Decrypt only for thread participants via server APIs.';

-- In-app activity: tell the recipient they have a DM without storing message text.
alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_kind_check
  check (kind in ('like', 'save', 'repost', 'fork', 'message'));

alter table public.esi_social_notifications
  drop constraint if exists esi_social_notifications_target_kind_check;

alter table public.esi_social_notifications
  add constraint esi_social_notifications_target_kind_check
  check (target_kind in ('moment', 'project', 'dm_thread'));

comment on table public.esi_social_notifications is
  'Inbound II.I alerts (like, save, repost, fork, message). Message rows never include body text.';
