-- Trace overlay feature ring (ADR-017 Phase A).

insert into public.feature_flags (key, description, enabled, default_ring, travel_stage)
values
  (
    'trace_overlay',
    'Trace paper underlays on Working sheets. Gates session.trace.overlay_enabled.',
    true,
    'staff',
    'on_mvp'
  )
on conflict (key) do update
set
  description = excluded.description,
  enabled = excluded.enabled,
  default_ring = excluded.default_ring,
  travel_stage = excluded.travel_stage,
  updated_at = now();
