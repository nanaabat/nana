-- Doud (internal key hey_dood): voice and visual buddy inside Dood for Rhino and Illustrator.
-- Staff ring: the "Dood + Doud" download and /api/dood/hey answer for staff accounts only.
-- Widen to beta / public only after the voice loop is proven on esi-test, then p4x2q8, then tryesi.
insert into public.feature_flags (key, description, enabled, default_ring, travel_stage)
values
  (
    'hey_dood',
    'Doud voice and visual buddy inside Dood (Rhino and Illustrator). Points at controls, runs named Dood commands, remembers through the OOO memory layer. Never edits geometry.',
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
