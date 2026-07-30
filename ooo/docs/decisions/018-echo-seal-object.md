# ADR-018: Echo Seal as a first-class object

**Status:** Accepted  
**Date:** 2026-07-21  
**Related:** [ADR-016](016-echo-sheet-knife-seal-compare.md) · [echo-sheet-model](../echo-sheet-model.md) · [protocol create_marker](../protocol.md)

## Context

Seal began as local `SealStore` + `[seal]` labels on `ooo_moments`. That was enough for Rhino UX, but not for:

- a Connect-class page with durable identity
- crash soft-auto with an honest promise
- pin / Open Exact / Compare / Knife / Fork as actions on one handle
- cross-surface URL (`/echo/seals?seal_id=`)

Mist **Checkpoint** remains live-collab publish. Echo **Seal** remains solo (or review) milestone.

## Decision

### Seal object

```text
Seal {
  id, vault_id, sheet_id?, sheet_path?,
  timeline_id, tip_record_id,
  span: { from_record_id?, to_record_id },
  kind: manual | crash | nudge | session | review,
  promise: named_tip | last_synced_tip | viewport_unknown,
  pin: { requested, status, core_marker_id? },
  name, note?, actor?,
  dismissed_at?, promoted_from_kind?
}
```

### Storage

| Layer | Role |
|-------|------|
| Esi `ooo_echo_seals` | Product truth + Seals page + lifecycle |
| Core `markers.json` via `POST /v1/projects/{id}/markers` | Tip pin (create_marker) |
| Local `SealStore` | Offline Rhino chrome |
| `ooo_moments` `[seal]` | Chronicle back-compat |

### Crash promise

Crash soft-seal marks **last synced / timeline tip**, kind=`crash`, promise=`last_synced_tip` (or `viewport_unknown` if tip ≠ SyncedRecordId). It does **not** claim unsaved viewport bytes.

### Lifecycle

- Rename / note (thin L4)
- Promote auto kinds → `manual`
- Dismiss (hide; history remains)

### Actions (ports)

Seal is the stable address for Compare, Knife, Fork, Land, share. Web lists hints; Rhino runs the verbs.

### Land identity (locked, all models)

**A Seal tip is a moment.** Selecting a Seal focuses History on the **moments that led to it**; picking the tip or any span moment rebuilds exact geometry via the same Land / preview-Land path as History (`pull-configuration` at that record). No hollow Seal viewer. Soft-auto crash Seals Land their synced tip the same way. Applies wherever Echo Capture / Land is on (Solo Echo, Pair, Trio, All). See [ooo-laws](../ooo-laws.md) Law 3.6 · Law 4.7.

### History chrome (Rhino)

**Seals tab first** (default): big named Seals as the travel list; open a Seal to scrub its small moments. **Moments tab** behind: full capture log. Seal does not rewrite Core moments; it groups the span since the previous Seal. Unsealed tip work shows as **Working** on the Seals tab until the next Seal.

## Consequences

- Apply migration `20260721140000_ooo_echo_seals.sql` on each host before relying on the page.
- EchoSetup ≥ 1.5.53 writes Seals through `POST /api/ooo/seals` and Core markers.
- Do not rename Mist Checkpoint to Seal.
