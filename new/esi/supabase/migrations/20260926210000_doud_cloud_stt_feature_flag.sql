-- Optional cloud STT for Doud (local Whisper stays default on hosts).
insert into public.feature_flags (key, description, enabled, default_ring, travel_stage)
values
  (
    'doud_cloud_stt',
    'Staff-only cloud speech-to-text session for Doud. Hosts keep local Whisper unless this ring and ESI_DOUD_STT_API_KEY are on.',
    true,
    'staff',
    'started'
  )
on conflict (key) do update
set
  description = excluded.description,
  enabled = excluded.enabled,
  default_ring = excluded.default_ring,
  travel_stage = excluded.travel_stage,
  updated_at = now();
