# OOO Laws

**Status:** Canonical rules for every host connector (Rhino, Illustrator, Revit, InDesign, Blender, Autodesk products, Raspberry Pi, robotics sims, and hosts not built yet)  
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
9. **Canvas truth (Dood 1.8.52+):** the host keeps one variable for "which moment the real geometry is" (`DocumentSession.WorkingRecordId`). The timeline tip is history, not the canvas: after a committed Land at a past moment, the tip is **not** on screen, and selecting the tip Seal must rebuild it (never "Already at" on stale Working). Clear / Back / Seal keep that truth. Every canvas flag is written through one owner (`SetCanvasWorking` / `SetCanvasEchoStage` / `ExitEchoStageFlags`).
10. **Past edit appended to tip must equal the canvas:** when a past edit is recorded onto the tip without an armed past-edit mode, the record is extended so Core's new state equals what the user sees (tip-only nodes removed, poses re-synced). Nothing is invented; anything not expressible is counted and reported (`past_edit.reconciled`).
11. **Click = Here, Land is explicit:** hover and click both stage the moment (0 s, overlay). Working is rewritten only by the Land button, Return to latest, Compare Looking, Zip, or the first geometry command started from a Here overlay (lazy Land at BeginCommand with selection carried by node id). View / select / Undo commands never trigger it.

---

## Law 4 — History panel (human process)

1. **Newest-first list** with time + label per moment.
2. **Scroll** when history grows (buttons or native scrollbar).
3. **Select a row** → **preview** that moment on canvas (scrub step-by-step through the process). Sealed tips show a Seal mark; selecting them still previews geometry. Hover = Peek (amber), click = Here (blue); both are overlay only. Opening a Seal prefetches its whole drill (bounded) so scrubbing never waits; while a moment is still building the status says "Loading X… canvas still shows the previous moment".
4. **Land** commits the preview (Working becomes that exact moment); the first geometry command from a Here overlay does the same automatically; **Latest** returns to the newest moment.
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

Illustrator Dood today: **1A + 1B spatial** plus a **1D path snapshot** (local geometry journal keyed by record). Land applies pose from `pull-configuration` and path points from the snapshot. Seal never Lands.

---

## Law 8 - Esi session (idle is not logout)

One human account. One machine device lease. Desk, CAD hosts, and every model inherit that session. Connectors must **never** block modeling with “session expired” while the machine can still renew.

The old text (GoTrue `refreshToken` as the CAD session, Echo Setup as re-login) is retired. Website login stays GoTrue. The PC session is an AWS device lease (parking permit). Dood is the CAD adapter. Models inherit the permit.

1. **Device lease is the session.** After first browser link (Desk or Dood), the PC stores `deviceLeaseToken` under `~/.esi/profiles/{esi-test|tryesi}` (plus OS-backed Desk copy). CAD remints Core with `x-echo-device-lease`. GoTrue access + refresh are first-link only. Do not rotate GoTrue on every capture. Do not treat renderer `localStorage` as source of truth. Do not bake the current website JWT into a setup script as identity.
2. **Idle is not logout.** Closing Desk or CAD for days or weeks is not Sign out. Extend the lease on use (sliding window). Connect only when the lease is missing, revoked, or billing-dead. Network fail is retry later, still signed in.
3. **Silent renewal.** On launch and before capture / history / Seal: remint `core_token` from the lease. If no lease yet and a GoTrue refresh still exists, exchange it once for a lease. No student-facing expiry copy during normal use.
4. **One store on this PC.** Desk, Rhino, Illustrator, Revit, InDesign, AutoCAD, Maya, 3ds Max, Fusion, Blender, Raspberry Pi, Andy / Isaac sims, and every future host share the same lease for that host profile. esi-test and tryesi stay separate key rings. Serialize writers with the per-profile lock. Always re-read disk after the lock. Desk may cache lease and session fields in renderer `localStorage`, but OS-backed secrets are the source of truth: when booting or when silent renewal fails, overwrite stale cached lease and refresh/access values from the OS backup (do not only fill missing fields). Do not give each model or each host its own login.
5. **Setup is install, not identity.** Dood installs adapter bits. Version bumps and Desk OTA replace binaries only. They must not move or erase the lease. Dood scripts may embed short-lived GoTrue tokens only to bootstrap the one-time install and create the device lease. After the lease exists, future session survival must be based on the lease, not on the baked token. What’s New is not Sign in. Re-run browser Sign in only when the lease is missing or the server says it is dead.
6. **Models inherit the session.** Echo, ORWD, Mist, Inum, and Trace appear **inside Dood**. They are entitlements on `GET /api/ooo/session` plus one short-lived `core_token` for OOO Core. They are not separate logins or separate CAD installs. Mist vault roles live inside `core_token` v2 claims. New model = capability, not Connect.
7. **Soft pause, not wipe.** Auth or Core failure: keep geometry + vault id, pause capture, alert once. `OooConnect` resumes the same History after the lease or Core recovers.
8. **Reuse, do not revoke the family.** If a leftover GoTrue refresh is presented after rotation, return the successor pair (ledger). Never call GoTrue on a known predecessor.

Canonical constants: `new/esi/lib/echo/echo-session-contract.ts`. Portable clients: `ooo/connectors/shared/` (JS + Python). Leases: `echo_device_leases` on AWS RDS.

---

## Host annex (quick reference)

| Host | Native ref | Capture trigger | Land (current) |
|------|------------|-----------------|----------------|
| **Rhino** | `rhino:{guid}` | Command end + transform hooks | Full purge + rebuild from pool |
| **Illustrator** | `illustrator:{uuid}` | 400ms poll + geometry sig | Pose + path-point restore + hide later-born on preview |
| **Revit** | `revit:{uniqueId}` | DocumentChanged + Idling | Spatial location pull |

---

## Related docs

- [Protocol](protocol.md) — wire format
- [Primitives](primitives.md) — Record, NodeId, SpatialEntity
- [MVP 1 Sub-Stages](mvp1-sub-stages.md) — 1A–1F gates
- [Illustrator Adapter](adapters/illustrator.md)
- [Rhino Adapter](adapters/rhino.md)
