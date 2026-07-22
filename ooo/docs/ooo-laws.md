# OOO Laws

**Status:** Canonical rules for every host connector (Rhino, Illustrator, Revit, InDesign, …)  
**Engine:** `OOO-ECHO-r1` (Echo) unless a host ships on another profile  
**Audience:** Connector authors, QA, and studio testers

These are not suggestions. Every CAD-specific OOO must obey them so history, land, and travel behave the same everywhere.

---

## The stance

> *"I can travel through the complete history of my document — and land on any moment exactly as it was."*

If a host cannot land exact state at a moment, it is **not** Echo-complete for that channel yet (label the gap in the host adapter doc).

---

## Law 1 — Chronicle (append-only story)

1. **Moments are append-only.** Never rewrite or delete timeline records on the host.
2. **Every meaningful edit becomes a moment** with a human label (`Create: Rectangle`, `Move: Path`, `Edit (create 2, delete 1)`, …).
3. **`Project genesis`** is always the first moment on a new vault.
4. **Provenance** on every record: `{ actor, tool }` where `tool` is the host id (`illustrator`, `rhino`, `revit`, …).

---

## Law 2 — Capture (watch the document, not the menu)

1. **Capture is host-driven.** Poll or command hooks must detect *document diffs* (create / move / reshape / delete), not rely on a complete menu-command list.
2. **Channels (minimum Echo spatial):**
   - `spatial.moved` — transform changes
   - `geometry.created` — new entities born at this moment
   - `geometry.removed` — entities that die at this moment
3. **Native ref format:** `{host}:{stable-id}` (e.g. `illustrator:{uuid}`, `rhino:{guid}`).
4. **Unsaved documents are first-class.** Vault anchors may live in `~/.esi/` when no file path exists (crash recovery).
5. **Errors surface.** Failed capture or submit must show in the host panel — never fail silently in the poll loop.

---

## Law 3 — Land (time travel)

1. **`pull-configuration` at record `at`** is the source of truth for what exists at that moment.
2. **Land is absolute for spatial Echo 1B:** the canvas must match configuration at `at`:
   - Apply poses (matrices) for entities that exist at `at`
   - **Remove** entities born after `at`
   - **Restore** entities born on or before `at` (full geometry when pool available; spatial-only hosts may report `missing` until geometry channel ships)
3. **Land is undoable** in the host where the API allows (Rhino undo record; Illustrator: user Undo after land).
4. **After land, rebaseline** host tracking so capture does not emit spurious create/delete.
5. **Return to latest** must always be available (`Latest` button / command).
6. **Seal Land identity (all models):** A Seal tip **is** a moment. Selecting a Seal opens the **span of moments that led to it**; selecting the Seal tip or any moment in that span must use the **same Land / preview-Land path** as selecting a History row. No Seal-only hollow viewer. Soft-auto / crash Seals obey the same rule for their synced tip. Hosts with Echo Capture (Solo Echo, Pair, Trio, All) all follow this; Mist Checkpoint remains Mist publish, not a substitute Land.
7. **Geometry hard lock (Seal / Knife / Fork / Branch):** Naming a Seal, Knifing at tip, Forking at tip, or BranchExplore must **not** rebuild or misplace the canvas. The viewport stays as the user left it. Land is only for explicit travel (Open moments, Land here, Return to latest) or StayOnMain / BranchMerge when parent future must be replayed onto the canvas.

---

## Law 4 — History panel (human process)

1. **Newest-first list** with time + label per moment.
2. **Scroll** when history grows (buttons or native scrollbar).
3. **Select a row** → **preview** that moment on canvas (scrub step-by-step through the process). Sealed tips show a Seal mark; selecting them still previews geometry.
4. **Land here** commits the preview; **Latest** returns to the newest moment.
5. **Show state** — `[viewing]` while previewing; `[landed]` after commit.
6. **Auto-refresh** after capture submit (user should not need manual Refresh to see new moments).
7. **Seal picker** (Look Seal / Seal list) → filter History to moments that led to that Seal, then same preview Land as a row click (with or without Compare). Clicking a ◆ Seal row in History does the same.

---

## Law 5 — Vault binding

1. **One vault (`project_id`) per connected document session** unless user explicitly forks/branches.
2. **Anchor fields (minimum):** `vault_id`, `ooo_endpoint`, `protocol`, `engine_profile_id`, `document_key`, `last_synced_record_id`.
3. **Stale anchors:** if Core returns `404 project not found`, clear local anchor and create a fresh vault — never show raw API errors to students.
4. **Always use live Esi session endpoint** for Core URL; do not trust stale `ooo_endpoint` in old anchor files.

---

## Law 6 — Engine profile

1. Ship with pinned profile id (Echo: `OOO-ECHO-r1`).
2. Store `engine_profile_id` in vault anchor.
3. Do not mix records from different profiles in one vault.

---

## Law 7 — Trust gates (before widening scope)

| Stage | Host must pass |
|-------|----------------|
| **1A** | History grows while modeling; no land yet |
| **1B** | Land restores **positions** and **object count** at moment |
| **1C** | Land restores **appearance** (material / layer / stroke) |
| **1D** | Land restores **shape** (trim, boolean, profile edits) |
| **1F** | 5+ testers, **zero wrong landings** in a week |

Illustrator Echo today: **1A + 1B spatial** (pose + hide/remove extras on preview; geometry journal for path scrub). Geometry recreate on land (1D) follows when geometry pool is wired.

---

## Law 8 — Esi session (no expiration prompts)

Connectors must **never** block modeling with “session expired” while the machine can still renew auth.

1. **Echo Setup stores `refreshToken`** in `~/.esi/config.json` beside `accessToken` and `appUrl` (all CAD hosts).
2. **Silent renewal** — before Connect, capture, or history refresh:
   - Proactively refresh when the access JWT expires within **10 minutes**
   - On `401` from `GET /api/ooo/session`, call `POST /api/desktop/auth/refresh`, persist new tokens, retry once
3. **No student-facing expiry copy** during normal use — renewal is automatic; users keep working in CAD.
4. **Re-setup only when refresh fails** (revoked refresh token, billing block, or missing `refreshToken` on old installs).
5. **Same rule everywhere** — Rhino, Illustrator, Revit, InDesign, and future hosts share this contract (`lib/echo/echo-session-contract.ts` on Esi).
6. **Serialize refresh** — one named mutex / lock per machine before `POST /api/desktop/auth/refresh`. Concurrent refresh burns Supabase tokens (`Already Used`) and hard-locks Connect.
7. **Soft pause, not wipe** — on auth or Core failure: keep geometry + vault id, pause capture, alert once. `OooConnect` resumes the same History after re-auth / Core recovery.

---

## Host annex (quick reference)

| Host | Native ref | Capture trigger | Land (current) |
|------|------------|-----------------|----------------|
| **Rhino** | `rhino:{guid}` | Command end + transform hooks | Full purge + rebuild from pool |
| **Illustrator** | `illustrator:{uuid}` | 400ms poll + geometry sig | Pose + hide later-born on preview |
| **Revit** | `revit:{uniqueId}` | DocumentChanged + Idling | Spatial location pull |

---

## Related docs

- [Protocol](protocol.md) — wire format
- [Primitives](primitives.md) — Record, NodeId, SpatialEntity
- [MVP 1 Sub-Stages](mvp1-sub-stages.md) — 1A–1F gates
- [Illustrator Adapter](adapters/illustrator.md)
- [Rhino Adapter](adapters/rhino.md)
