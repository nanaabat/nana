# OOO — memory infrastructure

OOO is the engine layer for **2D/3D CAD creative memory**: vaults, commits, Chronicle, Jump, merge policy for binaries. **Esi** (web, desktop, portfolio) is built on top.

## Layout

```
lib/ooo/
  positioning.ts       engine ↔ product map, Esi features → OOO modules
  vocabulary.ts        OOO term definitions (Vault, Chronicle, Jump, …)
  bundle-tiers.ts      SKU tier codenames (Moment…Arc — not Chronicle)
  module-ids.ts        engine modules (OOO-COMMIT-1, OOO-MAP-1, …)
  echo-model.ts        Echo bundle (OOO-ECHO-rN)
  engine-manifest.ts   GET /api/ooo/engine-manifest
  entitlements.ts      deploy + per-user module grants
  index.ts             exports
```

Import vocabulary and module maps from here — do not scatter OOO terms across the app.

## Host model preference (Echo / ORWD / Mist / Inum)

Account-scoped active model: `user_preferences.preferences.ooo_host_model_id`.
Resolution: header → server user pref → cookie → default entitled.
See [`ooo/docs/ooo-host-models.md`](../../../ooo/docs/ooo-host-models.md).

## API

`GET /api/ooo/engine-manifest` — `positioning`, `vocabulary`, `module_ids`, `named_bundles`, `release_pulse`

## Docs

[`docs/ooo/README.md`](../../docs/ooo/README.md) · [`docs/ooo-vocabulary.md`](../../docs/ooo-vocabulary.md)

## CLI (optional)

`packages/ooo-cli` — writes `.ooo/config.json` (local vault anchor). Not required for Esi.
