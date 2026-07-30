-- Mist live shared-canvas feature ring (ADR-014 Phase 4).

insert into public.feature_flags (key, description, enabled, default_ring, travel_stage)
values
  (
    'mist_live',
    'Mist live session (2 mutators + observe). Gates session.mist.live_enabled.',
    true,
    'beta',
    'on_beta'
  )
on conflict (key) do update
set
  description = excluded.description,
  enabled = excluded.enabled,
  default_ring = excluded.default_ring,
  travel_stage = excluded.travel_stage,
  updated_at = now();
