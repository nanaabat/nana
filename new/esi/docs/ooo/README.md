# OOO documentation

**OOO** — memory infrastructure for 2D/3D CAD. **Esi** — the product built on it.

## Index

| Doc | Audience |
|-----|----------|
| [OOO vocabulary](../ooo-vocabulary.md) | Terms: Vault, Chronicle, Jump |
| [Versioning strategy](../ooo-versioning-strategy.md) | Beta mental model |
| [Technical architecture](../ooo-technical-architecture.md) | APIs, sync, objects |
| [Module registry](../ooo-module-registry.md) | `OOO-COMMIT-1`, … |
| [Bundle revisioning](../ooo-bundle-revisioning.md) | `OOO-ECHO-rN` |
| [Pulse codenames](../ooo-pulse-codenames.md) | Release names |

## Code source of truth

- `lib/ooo/positioning.ts` — engine ↔ Esi feature map
- `lib/ooo/vocabulary.ts` — OOO terms
- `lib/ooo/engine-manifest.ts` — `GET /api/ooo/engine-manifest`

## Layers

```
Esi (product)     web · desktop · portfolio · time machine
OOO (engine)      commit · map · file · ptr · merge · export
Storage           Supabase · object store
```
