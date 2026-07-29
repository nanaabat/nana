-- Post-meeting thank-you (EOD) and missed-meeting rebook markers.

alter table public.beta_intro_bookings
  add column if not exists post_meeting_thanks_sent_at timestamptz;

alter table public.beta_intro_bookings
  add column if not exists missed_meeting_rebook_sent_at timestamptz;

comment on column public.beta_intro_bookings.post_meeting_thanks_sent_at is
  'When the end-of-day post-meeting thank-you email was sent.';

comment on column public.beta_intro_bookings.missed_meeting_rebook_sent_at is
  'When the missed-meeting rebook email was sent (pre-agreement no-show path).';
