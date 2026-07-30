-- Soft-hold slots for shared in-house calendar (Slot Service).
-- Hold + confirmed block availability; cancelled rows no longer occupy the unique slot.

alter table public.beta_intro_bookings
  add column if not exists hold_expires_at timestamptz;

alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_status_check;

alter table public.beta_intro_bookings
  add constraint beta_intro_bookings_status_check
  check (status in ('hold', 'confirmed', 'cancelled'));

-- Replace forever-unique (host, starts_at) so cancelled/expired rows can free the slot.
alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_host_starts_unique;

drop index if exists beta_intro_bookings_host_starts_unique;
drop index if exists idx_beta_intro_bookings_active_host_starts;

create unique index if not exists idx_beta_intro_bookings_active_host_starts
  on public.beta_intro_bookings (host_email, starts_at)
  where status in ('hold', 'confirmed');

create index if not exists idx_beta_intro_bookings_hold_expires
  on public.beta_intro_bookings (hold_expires_at)
  where status = 'hold';

comment on column public.beta_intro_bookings.hold_expires_at is
  'When status=hold, slot is reserved until this time; then released to cancelled.';
