# OOO — Esi versioning (working name)

**OOO** is the working name for Esi’s **versioning and change-tracking model**. It will be specified in more detail later. The desktop commit UI exposes **codename tiers** so people can choose which **versioning lens** they are working in once OOO is fully defined.

## Codenames (tiers)

These are **not** semver bumps by themselves — they describe **how** a change is framed in the OOO system:

| Codename   | Role (TBD) |
|-----------|------------|
| **Moment**   | Smallest unit of intent / note (working label). |
| **Echo**     | Resonance with web app / published state (working label). |
| **Trace**    | Lineage / provenance of change (working label). |
| **Snapshot** | Point-in-time capture (working label). |
| **Chronicle** | Longer arc / narrative of work (working label). |

Exact semantics, APIs, and mapping to **lanes**, **commits**, and **Time Machine** will be defined in a future spec.

## Versioning models

Later, OOO will support **multiple versioning models** (e.g. different rules for creative vs. engineering workflows). The desktop will let users **pick a model** once those are published. Until then, the **OOO** dropdown only selects a **codename tier** as a **preference** stored with the tab; the server may ignore unknown fields until the API is updated.

## Layer (composer, left pill)

The **Layer** control is the place to choose **what kind of lane** this push uses (e.g. model, drawings). How **Layer** maps to OOO **codenames** and to backend `lane_key` is **to be designed** — including whether “layer” is a separate dimension from lane or a renamed lane selector. For now it remains the **lane** sent to the API as `lane_key`.

## Desktop behavior (current)

- **Layer** (left pill): maps to API `lane_key` (`model` | `drawings` | `presentation` | `other`). Labels are title-case in the UI.
- **OOO** (right pill): selects the codename tier; value is stored per tab and sent on push as multipart field **`ooo_version`** (`moment` | `echo` | `trace` | `snapshot` | `chronicle`). The API may ignore this until OOO is implemented server-side.

## References

- Desktop commit panel: `src/renderer/index.html` (composer).
- Tab state persists `laneKey` and `oooVersion` in `localStorage` (see `renderer.js`).

---

*This document is intentionally incomplete; update it when OOO is formally defined.*
