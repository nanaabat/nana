-- Allowlist emails for restricted July Beta program miniapps.

create table if not exists public.program_miniapp_grants (
  id uuid primary key default gen_random_uuid(),
  miniapp_id text not null,
  email text not null,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint program_miniapp_grants_email_len check (char_length(email) between 3 and 200),
  constraint program_miniapp_grants_miniapp_len check (char_length(miniapp_id) between 2 and 64),
  constraint program_miniapp_grants_note_len check (note is null or char_length(note) <= 500),
  constraint program_miniapp_grants_unique unique (miniapp_id, email)
);

create index if not exists idx_program_miniapp_grants_email
  on public.program_miniapp_grants (lower(email));

create index if not exists idx_program_miniapp_grants_miniapp
  on public.program_miniapp_grants (miniapp_id);

alter table public.program_miniapp_grants enable row level security;
