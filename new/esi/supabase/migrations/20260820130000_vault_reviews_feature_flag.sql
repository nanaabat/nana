-- Reviews UI feature ring (vault collab hub). Staff and beta dogfood by default.

insert into public.feature_flags (key, description, enabled, default_ring, travel_stage)
values
  (
    'vault_reviews',
    'Vault Reviews (lane to main). Gates Reviews tab and Merge to main UI.',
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
