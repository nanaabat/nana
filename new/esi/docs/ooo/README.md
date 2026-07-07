# OOO documentation (Esi)

**OOO** — memory infrastructure for 2D/3D CAD. **Esi** — the platform built on it.

> **Canonical engine specs** (Record, NodeId, protocol, ADRs, MVP gates) live at the monorepo root: [`../../../../ooo/docs/README.md`](../../../../ooo/docs/README.md)

## Index (Esi beta vocabulary & manifest)

| Doc | Audience |
|-----|----------|
| [OOO vocabulary](../ooo-vocabulary.md) | Terms: Vault, Chronicle, Jump |
| [Versioning strategy](../ooo-versioning-strategy.md) | Beta mental model |
| [Technical architecture](../ooo-technical-architecture.md) | APIs, sync, objects |
| [Module registry](../ooo-module-registry.md) | `OOO-COMMIT-1`, … |
| [Bundle revisioning](../ooo-bundle-revisioning.md) | `OOO-ECHO-rN` |
| [Pulse codenames](../ooo-pulse-codenames.md) | Release names |

## Local test (sign-in + OOO)

[`docs/ooo-local-login-test.md`](../ooo-local-login-test.md) — start Core + Esi, sign in, Chronicle engine switcher.

## Code source of truth

- `lib/ooo/positioning.ts` — engine ↔ Esi feature map
- `lib/ooo/vocabulary.ts` — OOO terms
- `lib/ooo/engine-manifest.ts` — `GET /api/ooo/engine-manifest`
- `lib/ooo/session.ts` — `GET /api/ooo/session` (post sign-in)
- `lib/ooo/engine-profiles.ts` — selectable engines on Chronicle

## Layers

```
Esi (product)     web · desktop · portfolio · time machine
OOO (engine)      commit · map · file · ptr · merge · export
Storage           Supabase · object store
```
