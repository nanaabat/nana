# OOO vocabulary

**OOO** is the memory infrastructure for 2D/3D CAD. **Esi** is the product. Canonical definitions: [`lib/ooo/vocabulary.ts`](../lib/ooo/vocabulary.ts).

## Layers

| Layer | Name | Role |
|-------|------|------|
| Engine | **OOO** | Vaults, commits, Chronicle, Jump — built for creative binaries |
| Product | **Esi** | Web, desktop, portfolio — where makers work |

## OOO terms

| OOO term | Esi surface | Meaning |
|----------|-------------|---------|
| **Vault** | Vault | One home for 2D/3D assets and timeline |
| **Commit** | Save / checkpoint | Recorded state |
| **Branch** | Branch | Parallel lineage |
| **Merge** | Merge room | Human-reviewed converge |
| **Jump** | Time machine | Move through history |
| **Chronicle** | Timeline | History of the vault (append-only log) |
| **Workspace** | Studio | Current working files |
| **Vault anchor** | Paired folder | `.ooo/config.json` or sync |
| **Current** | Now | Active commit |

## Esi features → OOO modules

See `ESI_FEATURES_ON_OOO` in [`lib/ooo/positioning.ts`](../lib/ooo/positioning.ts).

| Esi feature | OOO concept | Module |
|-------------|-------------|--------|
| Vault timeline | Commit | `OOO-COMMIT-1` |
| Folder pairing | Vault | `OOO-MAP-1` |
| File memory | Artifact | `OOO-FILE-1` |
| Time machine | Jump | `OOO-PTR-1` |
| Branch & merge | Merge | `OOO-MERGE-1` |
| Export & restore | Chronicle | `OOO-EXPORT-1` |

## Engine profiles (switch on Chronicle)

After sign-in, `GET /api/ooo/session` returns entitlements, `ooo_endpoint`, and `engine_profiles[]`.
Users switch profiles on the vault Chronicle — not the same as the **Chronicle** history term.

| Profile id (example) | Label |
|------------------------|-------|
| `OOO-ECHO-r1` | Echo (default) |
| `OOO-MOMENT-r1` | Moment |
| `OOO-ECHO-r1@merge-classic` | Echo · Merge classic |

See `lib/ooo/engine-profiles.ts` and ADR-011 in the OOO repo.

## Bundle tier codenames (composer lens — not core terms)

Composer / SKU tiers — **separate namespace** from Chronicle (history):

| Tier codename | Meaning |
|---------------|---------|
| **Moment** | Smallest checkpoint beat |
| **Echo** | Full collaboration bundle (`OOO-ECHO-rN`) |
| **Trace** | Audit / file-to-lane trace tier |
| **Snapshot** | Point-in-time capture emphasis |
| **Arc** | Longest narrative / full-studio tier (was ~~Chronicle~~ — renamed to avoid colliding with **Chronicle** above) |

Legacy API value `chronicle` aliases to **`arc`**. See `lib/ooo/bundle-tiers.ts`.

## CLI (optional)

`packages/ooo-cli` writes `.ooo/config.json` for local vault anchor. Not required for Esi.

## Engine manifest

`GET /api/ooo/engine-manifest` — modules, Echo bundle, vocabulary, positioning.
