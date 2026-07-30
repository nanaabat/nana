# OOO Memory Infrastructure — Use Cases, Edge Cases & Self-Improvement Strategy

This document works through the scenarios that the durable-memory + time-travel system must handle,
the isolation guarantees that keep one file's history from leaking into another, and the strategy for
OOO to **learn from real usage** and **test ideas on itself** behind a firewall — without ever
touching real user history.

---

## 1. Identity & isolation — the file's "IP address"

A `.3dm` must keep **its own** OOO project and never inherit another file's history. Identity is
resolved in strict priority order (see `ConnectService.Connect`):

1. **Explicit override** (`OooConnect` with a project id, `OooVaults`, `OooRecover`).
2. **Embedded in-file identity** (`OooDocumentIdentity`) — written into the document's user-text and
   therefore travels *with the file* across move / copy / rename, even if the sidecar is lost.
   This is the authoritative, traceable identity.
3. **Per-file sidecar anchor** (`.ooo/<name>.json`) — path-validated (`host_path` must match).
4. **Same-path session** reuse (same document still open).
5. **Global `OOO_PROJECT_ID`** — *fallback only*, used when a file has no identity yet, and it never
   overwrites 1–4. (Previously this overrode everything, which was the one real bleed vector.)
6. **Create a new project.**

**Guarantees**
- Copying a `.3dm` to a new folder without its `.ooo/` sidecar still resolves to the right project
  via the embedded identity. If even that is stripped, no other file is matched — a fresh project is
  created (fail-safe, never cross-contaminate).
- The geometry pool, record log, and identity registry are **per project** on the Core, so geometry
  and node ids never cross project boundaries.
- **Firewall:** sandbox projects (`sandbox_` prefix) can never be bound to a live document
  (`SandboxGuard` + guard in `ConnectService`).

---

## 2. Core scenarios (worked through)

### Scenario A — Saved file, more edits, forgot to save, then closed *(the original trigger; SOLVED)*
- You open a saved `.3dm`, connect, do more work, **don't save**, close Rhino.
- OOO already recorded those edits (transforms **and** genesis geometry in the Core pool).
- Reopen the saved file → connect → the history panel shows the unsaved-future records → click the
  latest → **Land rebuilds the missing geometry from the pool** (`LandService.RebuildFromPool`).
- Handled by: geometry persistence on create + pool-rebuild on land.

### Scenario B — Crash → reopen as Untitled *(recovery; SOLVED via `OooRecover`)*
- Crash before any save. Reopen CAD as blank/Untitled (no path, no sidecar).
- The work lives on the Core under a project the new blank file knows nothing about.
- **`OooRecover`** lists recent sessions from the local journal (`SessionJournal`), you pick one, OOO
  attaches the current document and lands the latest state (rebuilding geometry from the pool).
- Save afterward → the recovered identity is embedded into the file from then on.
- To open an existing Esi vault by title (not a crash recover), use **`OooVaults`**.

### Scenario C — Opened a saved file but lost track of what/where it was saved *(SOLVED)*
- The file's embedded identity (or sidecar) reconnects it automatically; the history panel shows the
  full timeline, so you can time-travel to find the moment you were looking for.
- If the binding was stripped, `OooRecover` lets you match it to a known session by doc name /
  record count / recency.

---

## 3. Additional edge cases to keep designing against

| # | Edge case | Risk | Current handling / next step |
|---|-----------|------|------------------------------|
| 1 | **Save-As / duplicate file** | Two files share one embedded identity → divergence both writing to one project | Detect Save-As (new path, same embedded id) and **fork** a new project + re-stamp. *(next)* |
| 2 | **Two Rhino instances, same file** | Concurrent heads on one timeline | Per-session head + predecessor checks; **instance lock** blocks second connect on same vault path (MEMORY #2). Concurrent tip auto-forks (ADR-006). |
| 3 | **Core offline at connect** | No history, capture lost | Queue records locally and flush on reconnect (offline journal). **Wave 2** — see [offline-sync-acceptance.md](../../../docs/offline-sync-acceptance.md). |
| 4 | **Pool blob missing on land** | Object can't rebuild | Land already degrades gracefully (skips, logs); add a "partial recovery" report. *(done: graceful skip)* |
| 5 | **Huge / many created objects** | Upload storm on Copy of N | Content-address dedup (identical genesis = one blob) already collapses copies; add batch upload. *(partly done)* |
| 6 | **Block instances / nested refs** | Shared definition geometry | Instance pose + **definition blob once** (`ooo-rhino-blockdef-v1`); nested refs baked flat into definition. |
| 7 | **Layer / material / attribute changes only** | Not a spatial change → not captured | Appearance + material channel; **user-text** keys as `user_text:{key}`. |
| 8 | **Undo/redo storms** | Phantom records | Undo/Redo are skipped from capture; Land is the redo-equivalent. *(done)* |
| 9 | **File moved while open** | Path-based anchor stale | Embedded identity is path-independent → unaffected. *(done)* |
| 10 | **User opens the WRONG project via Recover** | History from another file lands into this one | Recover requires explicit user choice and shows doc name + counts; never automatic. *(done)* |

---

## 4. Learning layer — get better from real usage

OOO is **observation-driven, not hard-coded.** Capture/land correctness comes from directly diffing
the document (created / moved / removed), never from a fixed list of command names. On top of that, a
learning layer accumulates evidence so OOO can *reason about* commands it has and hasn't seen:

- **`LearningJournal`** (`%LOCALAPPDATA%/Ooo/learning.jsonl`): every capture logs `{command, moved,
  created, removed}`; every land logs `{applied, skipped, hidden, rebuilt_from_pool}`.
- **`CommandBehaviorModel`**: aggregates per-command tendencies and confidence:
  - `consumes-inputs` (Boolean / Trim / Split — high remove rate),
  - `spawns-objects` (Copy / Paste / Array / Mirror — high create rate),
  - `moves-only`, or `mixed`.
- This model is **advisory for labels** and **partially promoted for capture policy** (see
  `CapturePolicy`): bootstrap seeds always win; medium+ confidence promotes destructive/spawn
  handling; diff-shape inference covers first-time unknown commands.
- **`LearningCorpus`** (`LearningCorpus.cs`): frozen golden journal events regression-tested in
  `OooSelfTest` — any policy change must keep the corpus green before shipping.

View what OOO has learned any time with **`OooSelfTest`** (it prints the tendency table first).

### Guardrailed code promotion (rewriting connector logic safely)

OOO can **change how it captures** over time, but never by self-modifying the `.rhp` at runtime.
The promotion ladder:

| Tier | Source | Trust | Test gate |
|------|--------|-------|-----------|
| 0 | Generic document diff | Always on | `OooSelfTest` memory invariants |
| 1 | Bootstrap seeds (`CapturePolicy`) | Shipped list | Corpus + self-test |
| 2 | Learned class (journal → model) | ≥2 observations, same class | `LearningCorpus.GoldenEvents` |
| 3 | Diff inference (first-time unknown) | This moment's create/remove/move | Self-test diff cases |
| 4 | Connector code change | Human/CI merge | Sandbox replay + self-test ALL PASS |

**Rule:** tier 4 (actual C# changes) only ships when tiers 0–3 pass on the golden corpus *and*
the full sandbox memory pipeline passes. Real `learning.jsonl` from testers can be appended to the
corpus over time — that is how "enough data to test" becomes a permanent regression fixture.

**Not in scope for live Rhino:** runtime codegen or hot-patching the plugin. Offline, an agent may
propose a connector patch from journal evidence; humans promote it through the ladder above.

---

## 5. Self-testing behind a firewall — "try ideas on itself, don't push to main"

`OooSelfTest` runs the **entire** memory pipeline inside an isolated `sandbox_` project and asserts the
time-travel invariants — with hard walls so experiments can never reach real history:

**Firewalls**
- Sandbox projects use the reserved `sandbox_` id prefix (`SandboxGuard`).
- A live document is **refused** if it ever resolves to a sandbox project (`ConnectService` guard).
- The session/recovery journals **never** record sandbox projects.
- The self-test never calls into the live document/session for its assertions.

**What it verifies (each a PASS/FAIL invariant)**
1. Genesis geometry is persisted to the pool.
2. A move replays at the correct pose at its record.
3. A removed input **dies** at/after its record (no resurrection later).
4. A created copy survives to head at its pose.
5. Persisted geometry is **rebuildable** from the pool (the close-without-save fix).
6. The firewall blocks a live bind to the sandbox.

**Promotion rule:** changes to capture/land/persistence should keep `OooSelfTest` green before being
relied on. Failures explicitly say *"do not promote changes to main until resolved."* This is the
seed of a safe self-improvement loop: replay recorded real sessions into the sandbox, try a candidate
strategy, assert invariants, and only adopt it if every wall holds and every invariant passes.

---

## 6. Material & appearance memory (1C / 1C+)

Land restores not just *where* and *what*, but *how it looked*. Two layers, both observation-driven (we
read attributes/RDK state — we never branch on the command or the render engine):

**1C — display appearance (per-object attributes)**
- Captured by diffing each object's attributes across a command: `color`, `color_source`,
  `material_index`, `material_source`.
- Stored in the record's `material` delta → Core `appearance.properties` → re-applied on Land.

**1C+ — render materials (definitions + textures)**
- A render material (Rhino PBR, **V-Ray**, **Enscape**, …) is a `RenderContent`. We serialize *whatever*
  content is assigned with `SaveToFile(AlwaysEmbed)` — one self-contained `.rmtl` with **textures embedded** —
  and store that blob in the content-addressed pool. Restore is `LoadFromFile` + assign. **No per-engine
  code**: the engine's own data and textures ride inside the blob.
- Change detection uses the cheap cached `RenderHash` fingerprint per object. Capture is driven by RDK
  events (`RenderContent.ContentChanged`, `RenderMaterialsTableEvent`) debounced on idle — because material
  ops are panel-driven, not commands — plus a reconcile at command-end for created/edited objects.
- **Loop-safety:** material reconcile is suspended during Land, and Land updates the fingerprint after
  re-assigning a material, so the post-Land idle pass sees no change and emits nothing.
- **Baseline rule:** the first time a node's material is observed we *seed* the fingerprint without emitting,
  so opening a file full of existing materials does not flood the timeline. Materials present at connect
  time live in the `.3dm`; subsequent assignments/edits are what OOO records and time-travels.

**Known boundary — Lumion.** Lumion materials are applied **inside the Lumion project** via LiveSync, keyed
by Rhino layer/material names; they are *not* stored in the `.3dm`. There is nothing in the Rhino document
for OOO to record, so Lumion appearance is out of scope until a dedicated Lumion-side bridge exists. (V-Ray
and Enscape *do* store their materials as RenderContent in the file, so they are covered by 1C+.)

**Self-test coverage:** color time-travel (before/at/back), render-material serialize→pool→rebuild, and a
material-blob round-trip through the record + Core configuration.

---

## 7. Where this is headed
- Replay **recorded real sessions** (from the learning journal) into the sandbox to regression-test
  new heuristics against actual user behavior.
- Offline capture queue (Edge case #3) — shipped Wave 2 (`CaptureJournal` + flush on Core recover).
- Capture **genesis materials** at connect time (currently seeded, not recorded) so the very first
  appearance state also time-travels.
- A Lumion-side bridge to bring LiveSync material assignments into project memory.

---

## 8. Branching & design lines (planning)

For the full **Design Family Model** — DAG timelines, marriage/merge, DNA, custody, adoption,
branch-from-branch, and implementation phases — see
**[Design Family Model](../../../docs/design-family-model.md)** in the main docs.
