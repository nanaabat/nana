# OOO vocabulary

**OOO** is the memory infrastructure. **Esi** is the digital time machine product.

**Canonical Vault model (all layers):** [`docs/vault-core-model.md`](vault-core-model.md) · [`lib/vault/core-model.ts`](../lib/vault/core-model.ts)

UI strings: [`lib/ooo/vocabulary.ts`](../lib/ooo/vocabulary.ts) · Vault/Sheet: [`lib/ooo/vault-sheet.ts`](../lib/ooo/vault-sheet.ts)

## Layers

| Layer | Name | Role |
|-------|------|------|
| Memory | **OOO** | Remember and reconstruct what was built |
| Geometry | **GOS** | Geometry Operating System on OOO |
| Code | **Git** | Commits and repos on OOO |
| Versioning | **TEROS** (TV) | Versioning for geometry and code |
| Product | **Esi** | Chronicle, Vault Hub, time machine |
| Text | **Line** | Vault Line, Crit Line, Direct Line |

## Vault and Sheet

| Term | Meaning |
|------|---------|
| **Vault** | Project memory boundary. Immutable `vault_id`; renameable title. |
| **Sheet** | Tracked thing that evolves (CAD, code, media, …). One Vault. |
| **Seal** | Immutable remembered state of a Sheet at a moment. |
| **Moment** | Fine-grained event between Seals (Echo). Not a Seal. |
| **Vault home** | Optional linked folder (`.tv/vault.json`). Not the vault. Legacy `.ooo` still read. |
| **Knife** | Same vault, new sheet + new host window. |
| **Fork** | New vault (copy of history). |
| **Trace** | Trace-paper overlay. Never use "trace" for CAD files. |

```
Vault → Sheet → Seal
              → Moment (between Seals, Echo)
```

Id map: canonical `vault_id` in `ooo_vault_links`. Web `projects.id` is internal.

## Other terms

| OOO term | Esi surface | Meaning |
|----------|-------------|---------|
| **Moment** | History row | Event between Seals |
| **Seal** | Seal | Immutable remembered sheet state |
| **Path** | Path | Parallel line (TEROS lane) |
| **Fold** | Fold | Accept proposal; new Seal on main |
| **Land / Jump** | Time machine | Travel through Chronicle |
| **Chronicle** | Chronicle | Visual history of the vault |
| **Current** | Current | Accepted present Seal for a sheet |

## Esi features → OOO modules

See `ESI_FEATURES_ON_OOO` in [`lib/ooo/positioning.ts`](../lib/ooo/positioning.ts).

## Engine manifest

`GET /api/ooo/engine-manifest` includes `vault_core_model`, vocabulary, and TEROS.
