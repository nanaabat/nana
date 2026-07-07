# OOO — Esi versioning (working name)

**OOO** is the working name for Esi’s **versioning and change-tracking model**. It will be specified in more detail later. The desktop commit UI exposes **codename tiers** so people can choose which **versioning lens** they are working in once OOO is fully defined.

## Codenames (model version names)

These are **model version names** (similar to iOS-style naming), not semver bumps by themselves:

| Codename   | Role (TBD) |
|-----------|------------|
| **Moment**   | Smallest unit of intent / note (working label). |
| **Echo**     | Resonance with web app / published state (working label). |
| **Trace**    | Lineage / provenance of change (working label). |
| **Snapshot** | Point-in-time capture (working label). |
| **Arc** | Longer arc / narrative of work — top bundle tier (not OOO **Chronicle**, which is history log). |

Exact semantics and behavior profiles are still being defined. Not all model versions will be enabled at once; availability is staged as each version matures.

## Versioning models

Later, OOO will support **multiple versioning models** (e.g. different rules for creative vs. engineering workflows). The desktop lets users choose from **enabled model versions**. Until then, the **OOO** dropdown selects a **model version name** as a preference stored with the tab; the server may ignore unknown fields until the API is updated.

## Layer (composer, left pill)

The **Layer** control is the place to choose **what kind of lane** this push uses (e.g. model, drawings). How **Layer** maps to OOO **codenames** and to backend `lane_key` is **to be designed** — including whether “layer” is a separate dimension from lane or a renamed lane selector. For now it remains the **lane** sent to the API as `lane_key`.

## Desktop behavior (current)

- **Layer** (left pill): maps to API `lane_key` (`model` | `drawings` | `presentation` | `other`). Labels are title-case in the UI.
- **OOO** (right pill): selects the bundle tier codename; value is stored per tab and sent on push as multipart field **`ooo_version`** (`moment` | `echo` | `trace` | `snapshot` | `arc`). Legacy `chronicle` aliases to `arc`. The API may ignore this until OOO is implemented server-side.

## References

- Desktop commit panel: `src/renderer/index.html` (composer).
- Tab state persists `laneKey` and `oooVersion` in `localStorage` (see `renderer.js`).

---

## OOO docs for the beta (recommended read order)
- [OOO Versioning Strategy](../../docs/ooo-versioning-strategy.md) (product + layman mental model)
- [OOO Technical Architecture](../../docs/ooo-technical-architecture.md) (objects, contracts, sync, conflict policy)
- [OOO Beta Team Playbook](../../docs/ooo-beta-team-playbook.md) (how a 2D/3D architecture team should run checkpoints and reviews)

*This document is intentionally incomplete; update it when OOO is formally defined.*
