-- Head Lead screening bookings on the shared in-house calendar.

alter table public.head_lead_applications
  add column if not exists screening_booking_id uuid references public.beta_intro_bookings (id) on delete set null;

alter table public.head_lead_applications
  add column if not exists screening_starts_at timestamptz;

alter table public.head_lead_applications
  add column if not exists screening_host_email text;

create index if not exists idx_head_lead_applications_screening_booking
  on public.head_lead_applications (screening_booking_id)
  where screening_booking_id is not null;
