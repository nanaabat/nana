-- Pre-meeting (~30 min) Zoom reminder tracking.

alter table public.beta_intro_bookings
  add column if not exists pre_meeting_reminder_sent_at timestamptz;
