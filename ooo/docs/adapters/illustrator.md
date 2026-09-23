# Illustrator Adapter

**ToolRef:** `illustrator`  
**Native ref format:** `illustrator:{key}` (key = `item.uuid` when the host exposes it, else the `ooo:id:` note; identity survives Land recreation)  
**Phase:** Active (Dood 2.0 CEP panel)  
**Part of:** First GSD test cohort (with Rhino + InDesign)

2D spatial memory for diagrams, linework, and analytical drawings.

---

## GSD role

Students export from Rhino, but diagrams live in Illustrator. Pin-up story is incomplete without diagram history.

**Stance:**

> "I can travel through the complete history of my Illustrator document - and land on any moment exactly as it was."

---

## Entity mapping

| Illustrator | OOO |
|-------------|-----|
| Path | `SpatialEntity`, class `curve`, geometry `ooo-curve-v1` |
| Compound path | class `profile`, geometry `ooo-profile-v1` |
| Text frame | class `annotation` |
| Placed / raster / symbol / mesh | class `instance` |
| Fill / stroke / opacity | `material.modified` property `style` |
| Layer | `kind: Layer`, relation `contains` (later) |
| Artboard | spatial frame / project scope |

**Geometry is content addressed.** Every created or reshaped path serializes its exact anchors, handles, closure, and style, hashes it (`sha256:`), stores the blob in the Core pool (`/pool/sha256/{ab}/{rest}`) and the local cache (`~/.esi/dood-illustrator/geom/pool/`). Records carry `GeometryRef` on `geometry.created` and `old_ref` / `new_ref` on `geometry.modified`. Preview and Land rebuild from the blob, never from the current canvas, so nothing hallucinates. Pre-2.0 per-record snapshots under `~/.esi/echo-illustrator/geom/` are read as a fallback.

---

## Laws carried from Rhino Dood 1.8.52 (`ooo/docs/ooo-laws.md`)

| Law | Illustrator implementation |
|---|---|
| Canvas truth | `DoodCanvasTruth` holds `workingRecordId`. Only Land or a recorded edit moves it. Preview never does. |
| Echo stage | Hover / click hides Working items (visibility only) and shows tagged duplicates on locked layer `__DOOD_PREVIEW__` (note `dood:preview`). `doodStageClear` removes the layer and unhides. Working items are never transformed during preview. |
| Land is the sole Working write | `doodLandApply` rebuilds exact geometry, removes items that do not exist at that moment, protects items drawn during preview (`protectKeys`), keeps selection. |
| Lazy Land on edit | First edit while a past moment is on stage Lands that moment first, then records the edit as a diff against the tip (PastEditReconcile), so the timeline never lies. |
| Seal never Lands | Seal names `workingRecordIdOrHead`. One click; default name is the date and time (`Sep 23, 2026 · 7:12 PM`). Rename inline; re-POST upserts the same tip on Esi. |
| Vault name = date | New vaults are named `Sep 23, 2026 · 7:12 PM`. Double-click the vault name in the panel to rename (PATCH `/api/projects/{id}`). |
| Zero lag modeling | Capture is a local scan diff on an adaptive timer (0.7 s to 4 s, scales with document size). Core submit, pool upload, Esi mirror (events + moments, batched every 4 s / 25) all run after the record is built locally. Journal on transport failure. |
| Device permit (Law 8) | Panel reads `~/.esi/profiles/{profile}.json` shared with Rhino / Desk. If only a live GoTrue ticket exists it mints the lease itself (`POST /api/echo/device-lease`) once. Capture never sends GoTrue. |
| No CORS in CEP | All Esi and Core calls go through `dood-http.js` (Node `https`), not `fetch`, because the panel origin is `file://`. |

---

## Dood chrome

Header: connection dot, vault name (double-click to rename), document name, `···` for Connect / Refresh / Retry sync / Open in Esi / Self test.

List: **Seals** (Working row on top, newest Seal first). Click a Seal to drill into the moments that led to it. Hover a moment = preview; click = Here (sticky); ↑↓ or the arrows scrub; Esc back to Working; Enter Lands. Rows show `Working`, `Here`, or `Preview` badges.

Buttons: **Seal** (primary, always), **Land** (only when the shown moment is not Working), **Back to Working / Return to latest** (only when needed).

Theme: `dood-theme.js` reads Illustrator's `appSkinInfo.panelBackgroundColor` and rebuilds the `--esi-*` tokens (teal accent, no hardcoded ink) so the panel matches the user's UI brightness and follows `ThemeColorChanged`.

Panel opens with Illustrator (`<StartOn>` in the manifest). Fallback menu: **Window - Extensions - Dood**.

---

## Command learning (`dood-diff.js`)

Labels are derived from what changed, not from Illustrator's command names (CEP does not expose them):

| Signal | Label (Rhino "Command: object" phrasing) |
|---|---|
| New item | `Draw: <path>`, `Type: <text>`, `Place: <image>`, `Symbol: <name>` |
| Removed item | `Delete: <object>` |
| Translation only | `Move: <object>` |
| Same point count, same radial signature, new form | `Rotate: <object>` |
| Same point count, different size | `Scale: <object>` |
| Point count changed | `Add anchors: <object>` / `Remove anchors: <object>` |
| Same count, new radial signature | `Reshape: <object>` |
| Style signature changed | `Recolor: <object>` |
| Text signature changed | `Type: <object>` |
| Layer changed only | `Layer: <object> to <layer>` |
| Several signals at once | `Reshape + move: <object>` |
| Exact reverse of previous diff | `Undo: <previous label>` |
| Edit made while a past moment is on stage | `<label> (from <moment label>)` |

Multi-item edits collapse to `Move: 4 objects` or `Edit (recolor 2, reshape 1)`.

---

## Build

CEP source: `ooo/connectors/ooo-for-adobe/illustrator-cep/`  
Pure module tests: `node --test ooo/connectors/ooo-for-adobe/illustrator-cep/tests/pure-modules.test.mjs`  
Pack: `scripts/pack-cep.ps1` -> `new/esi/data/illustrator-beta/echo-illustrator-cep.zip` (bundle id stays `com.esi.echo.illustrator`, it is the install path)  
Bump: `new/esi/lib/echo/echo-setup-bump-policy.ts` (Illustrator + v2 + seq together)  
Student README: `ooo/connectors/ooo-for-adobe/illustrator/README.md`

See [GSD Story](../gsd-story.md).
