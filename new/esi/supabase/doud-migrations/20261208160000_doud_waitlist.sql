-- Doud account waitlist. One row per GoTrue user.
-- status: waitlisted (default) or approved. Approval is a manual update.
-- Apply on Doud's database only (supabase/doud-migrations).

create table if not exists public.doud_waitlist (
  user_id uuid primary key,
  email text not null,
  status text not null default 'waitlisted',
  joined_at timestamptz not null default now(),
  constraint doud_waitlist_status check (status in ('waitlisted', 'approved')),
  constraint doud_waitlist_email_len check (char_length(email) between 3 and 320)
);

create unique index if not exists doud_waitlist_email_key
  on public.doud_waitlist (lower(email));

alter table public.doud_waitlist enable row level security;

revoke all on table public.doud_waitlist from public, anon, authenticated;
grant select, insert, update, delete on table public.doud_waitlist to service_role;

drop policy if exists doud_waitlist_service_all on public.doud_waitlist;
create policy doud_waitlist_service_all
  on public.doud_waitlist
  for all
  to service_role
  using (true)
  with check (true);
