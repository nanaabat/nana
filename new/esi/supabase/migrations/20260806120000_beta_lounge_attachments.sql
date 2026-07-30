-- Beta Lounge: image/video attachments on chat messages (Instagram size caps enforced in app).

create table if not exists public.beta_lounge_attachments (
  id uuid primary key default gen_random_uuid(),
  -- Polymorphic message key: thread / channel reply / DM message id
  message_id uuid not null,
  message_kind text not null,
  uploader_user_id uuid,
  uploader_email text,
  storage_path text not null,
  content_type text not null,
  byte_size integer not null default 0,
  original_filename text,
  created_at timestamptz not null default now(),
  constraint beta_lounge_attachments_kind_check
    check (message_kind in ('thread', 'reply', 'dm')),
  constraint beta_lounge_attachments_path_unique unique (storage_path),
  constraint beta_lounge_attachments_size_check check (byte_size > 0)
);

create index if not exists beta_lounge_attachments_message_idx
  on public.beta_lounge_attachments (message_id, created_at asc);

alter table public.beta_lounge_attachments enable row level security;

revoke all on table public.beta_lounge_attachments from anon, authenticated;
grant all on table public.beta_lounge_attachments to service_role;

insert into storage.buckets (id, name, public)
select 'beta-lounge-media', 'beta-lounge-media', false
where not exists (select 1 from storage.buckets where id = 'beta-lounge-media');
