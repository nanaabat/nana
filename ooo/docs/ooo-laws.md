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
7. **Geometry hard lock (verbs never move the canvas):** Seal create, Knife, Zip / Marriage, Fork package, StayOnMain, BranchMerge, and BranchExplore must **not** rebuild, purge, or reposition the canvas. The geometry the user had when they invoked the command stays during and after it. History / vault / soft-link bookkeeping may update; **Land is only for explicit travel** (Open moments, History Land here, Return to latest, Compare Looking when Looking differs from Working). If a verb needs a past tip on canvas (Knife/Fork into the past), require the user to Land that moment first, then run the verb - never Land on their behalf.
8. **Past-edit modes (hard lock):**
   - **StayOnMain** - folds the edit onto main in Core; canvas stays as the user modeled.
   - **BranchMerge** - folds onto a branch in Core; canvas stays as the user modeled.
   - **BranchExplore** - opens explore line; canvas stays as the user modeled.
   Core may replay parent future onto the timeline; the host must not auto-Land that replay onto the viewport.

---

## Law 4 — History panel (human process)

1. **Newest-first list** with time + label per moment.
2. **Scroll** when history grows (buttons or native scrollbar).
3. **Select a row** → **preview** that moment on canvas (scrub step-by-step through the process). Sealed tips show a Seal mark; selecting them still previews geometry.
4. **Land here** commits the preview; **Latest** returns to the newest moment.
5. **Show state** — `[viewing]` while previewing; `[landed]` after commit.
6. **Auto-refresh** after capture submit (user should not need manual Refresh to see new moments).
7. **Seal picker** (Look Seal / Seal list) → filter History to moments that led to that Seal, then same preview Land as a row click (with or without Compare). Clicking a ◆ Seal row in History does the same.
8. **Seal UI hard lock (sync paused):** Manual Seal and the Seals list must keep working when Core sync is paused (`AccessPaused`). Local journal capture must keep running so Seal-after-first works (Boolean / Extrude advance the tip even when Core is down). RefreshHistory must still rebuild the Seals / Moments grid from local SealStore (+ best-effort history). Never return early on pause in a way that hides a just-created Seal. Capture sync may pause; naming a Seal must not look broken. Land may stay disabled until Core is reachable.
9. **AutoSeal is opt-in only:** Default off. Timed AutoSeal starts only when the user explicitly chooses **On** (human_opt_in). Changing Interval or NamePrefix must not enable the timer (OooAutoSeal + History button). When AutoSeal is on, one click turns it Off. Crash soft-seal (`kind=crash`, name `Recovered · …`) and Knife nudge remain separate quiet paths, not AutoSeal.

---

## Law 5 — Vault binding

1. **Vault holds many sheets.** A vault (`project_id`) is the project memory container. A **sheet** is one CAD file (e.g. one `.3dm`) under that vault. Knife adds another sheet in the same vault; Fork creates a new vault.
2. **OooConnect binds this sheet** to a vault for the current document session: reconnect via anchor/identity if present, else create a new vault, or the user picks an **existing** vault (`OooVaults` or History **Vault** dropdown) and chooses **NewSheet** (this canvas) or **ExistingSheet** (open `.3dm` in a new Rhino). History **Sheet** dropdown also opens another local sheet (geometry hard lock). One connected session = one sheet bound to one vault at a time (until Fork / explicit rebind).
3. **Anchor fields (minimum):** `vault_id`, `ooo_endpoint`, `protocol`, `engine_profile_id`, `host_path` (document path / sheet identity), `last_synced_record_id`.
4. **Stale anchors:** if Core returns `404 project not found`, clear local anchor and create a fresh vault — never show raw API errors to students.
5. **Always use live Esi session endpoint** for Core URL; do not trust stale `ooo_endpoint` in old anchor files.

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
4. **Same rule everywhere** — Rhino, Illustrator, Revit, InDesign, Desk, and future hosts share this contract (`lib/echo/echo-session-contract.ts` on Esi).
5. **Serialize refresh** — per-host lock (`~/.esi/profiles/{esi-test|tryesi}.refresh.lockdir`) plus named mutex before `POST /api/desktop/auth/refresh`. Concurrent refresh burns Supabase tokens (`Already Used`) and hard-locks Connect. esi-test and tryesi are separate key rings; never write one host's tokens into the other.
6. **Reuse, do not revoke** — `POST /api/desktop/auth/refresh` must return the successor pair if the presented refresh was already rotated (ledger on both esi-test and tryesi Supabase). Never call GoTrue on a known predecessor (that revokes the family).
7. **Soft pause, not wipe** — on auth or Core failure: keep geometry + vault id, pause capture, alert once. `OooConnect` resumes the same History after re-auth / Core recovery.
8. **Re-setup only when refresh fails** after lock + ledger (revoked account, missing `refreshToken`, or billing). Overnight and host-switch must not require Echo Setup.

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
