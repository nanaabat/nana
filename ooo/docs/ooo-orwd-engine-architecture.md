# OOO → ORWD → Rhino — engine architecture

How to build a **solid OOO engine first**, then **ORWD-specific** intelligence, then the **Rhino wedge** — including cold start, past Echo history, reference images, layers, and 2D vs 3D help.

Related: [echo-host-contract.md](echo-host-contract.md) · [orwd-cad-suggestions.md](orwd-cad-suggestions.md) · [orwd-echo-ml-plan.md](orwd-echo-ml-plan.md) · [../new/esi/lib/ooo/cad-host.ts](../new/esi/lib/ooo/cad-host.ts)

---

## Three tiers (never skip a layer)

```
┌─────────────────────────────────────────────────────────────┐
│  Tier 3 — Host wedge (ORWD Rhino first)                     │
│  HistoryPanel, Explore, Land preview, Picture, layer scope  │
└───────────────────────────────┬─────────────────────────────┘
                                │ uses
┌───────────────────────────────▼─────────────────────────────┐
│  Tier 2 — ORWD product (Esi + suggest APIs)                 │
│  Maturity, design brief, retrieval, rank, training store    │
└───────────────────────────────┬─────────────────────────────┘
                                │ uses
┌───────────────────────────────▼─────────────────────────────┐
│  Tier 1 — OOO engine (host-agnostic)                        │
│  Core records · chronicle · ToolRef · lanes · intent events │
└─────────────────────────────────────────────────────────────┘
```

| Tier | Repo / path | Owns | Must not own |
|------|-------------|------|--------------|
| **1 OOO** | `ooo/` Core + `new/esi/lib/ooo/` + `schemas/` | Records, geometry pool, chronicle contract, ToolRef, `lane_key`, `event_kind`, viewport previews | Rhino UI, ORWD ranking |
| **2 ORWD** | `new/esi/lib/ooo/orwd-*`, `ooo_orwd_*` DB | Suggest, pattern train, maturity, design brief, 2D/3D routing for help | Host commands, mesh capture |
| **3 Rhino** | `ooo/connectors/ooo-for-rhino/` | Capture, layers, Picture, explore UX, Land preview | Cross-host training logic |

**Rule:** Tier 3 calls Tier 2 APIs. Tier 2 reads Tier 1 chronicle + Core metadata only. Tier 1 never imports Rhino.

---

## Bootstrap: two entry paths

### A — Warm start (lucky: Echo history exists)

Past vault or resumed project → chronicle already has moments.

| Signal | Source | ORWD uses it for |
|--------|--------|------------------|
| Label / command habits | chronicle | v0 bigram |
| `change_classes` + `channels` | Echo payload | v1 CAD tokens |
| `source_tool` | `ooo_events` | Filter suggest 2D vs 3D |
| `lane_key` | ingest row | model vs drawings vs presentation |
| Viewport thumbs | `previewUrl` | Visual option grid |
| Prior explores | branch metadata | Fork suggestions |

**Maturity:** skip `blank` → start at `observing` or `learning` if `history_count ≥ 3`.

### B — Cold start (ORWD first, thin history)

No habits yet → ORWD offers **structure + intent capture**, not fake personalization.

| Offer | Tier |
|-------|------|
| Echo capture grows memory | 1 + 3 |
| New explore / Return to main | 3 |
| **Design brief** (text + reference image) | 2 |
| Lane + tool detection (2D vs 3D) | 1 + 2 |
| Layer-scoped edits | 3 → feeds scope in 1 |

See cold-start ladder in product copy: `learning_phase: blank | warming | observing | learning | personal`.

---

## Design brief — “what are you building?”

When habits are thin, ORWD needs **explicit intent** besides Echo memory.

### Inputs (all optional, composable)

| Input | Where captured | Stored as |
|-------|----------------|-----------|
| Text intent | ORWD panel / `/explore` upload flow | `ooo_events.event_kind=intent`, `intent` field |
| Reference image (web) | Esi explore / project attach | `artifact` event + blob in training store / storage |
| Reference image (Rhino) | Picture frame / BackgroundBitmap / drag-drop | Capture → record with `event_kind=artifact` |
| “Need help in 2D or 3D?” | Auto from active host + lane + file ext | `cadHostKind()` + user override |

Chronicle already supports this shape:

```typescript
// new/esi/lib/ooo/chronicle-identity.ts
event_kind?: "intent" | "action" | "artifact" | ...
intent?: string;
lane_key?: "model" | "drawings" | "presentation" | "other";
source_tool?: string; // rhino | illustrator | ...
```

### Design brief object (Tier 2 — ORWD)

```typescript
type OrwdDesignBrief = {
  project_id: string;
  /** Free text: "car door", "jury elevation", … */
  intent_text?: string;
  /** Chronicle record ids for reference images */
  reference_record_ids: string[];
  /** Resolved help mode */
  help_mode: "3d" | "2d" | "mixed" | "unknown";
  /** Active scope tags — see Layer section */
  scope_tags: string[];  // e.g. ["door", "body"]
  /** From maturity detector */
  learning_phase: "blank" | "warming" | "observing" | "learning" | "personal";
  /** Primary ToolRef for this session */
  primary_tool: string;
  lane_key?: "model" | "drawings" | "presentation" | "other";
};
```

**API:** `GET/PUT /api/projects/{id}/orwd/brief` (Tier 2) — merges explicit brief + inferred signals from chronicle.

---

## 2D vs 3D — how help routes

CAD file type and active host determine **what kind of help** ORWD offers.

### Tier 1 — classification (exists today)

`cad-host.ts`:

- `cadHostKind(tool)` → `"3d" | "2d" | "platform" | "unknown"`
- Rhino, Revit, … → **3d**
- Illustrator, InDesign → **2d**

Plus `lane_key` from Echo ingest (versioning strategy):

| Lane | Typical work | ORWD help style |
|------|--------------|-----------------|
| `model` | `.3dm`, `.rvt` | Spatial explore, Land preview, 3D next ops |
| `drawings` | `.ai`, plans | 2D composition, stroke/fill habits |
| `presentation` | decks, exports | Layout / export next steps |

### Tier 2 — routing

```
resolveHelpMode(brief, activeTool, lane_key, fileKind)
  → help_mode: 3d | 2d | mixed

buildOrwdSuggestions(chronicle, brief)
  → filter frames by source_tool + lane + help_mode
  → pick learning lane + candidate shape (spatial vs graphic)
```

**Examples:**

| User situation | help_mode | Suggest focuses on |
|----------------|-----------|-------------------|
| Rhino + `model` lane + `.3dm` | 3d | Extrude, fillet, explore fork, Land preview |
| Illustrator + `drawings` | 2d | Path ops, layer structure |
| Rhino + reference sketch (artifact) | mixed | Match sketch proportions in 3D (evidence = sketch record) |

Tier 3 hosts **declare ToolRef**; Tier 2 **never assumes Rhino**.

---

## Layer as scope (good first wedge)

Rhino **layers** are the near-term **part / scope** system before full semantic CAD.

| Rhino (Tier 3) | OOO chronicle (Tier 1) | ORWD (Tier 2) |
|----------------|------------------------|---------------|
| User names layer `Door_L` | Capture tags affected layers on record | `scope_tags: ["door_l"]` |
| Selection on layer | `payload.affected_layers[]` | Filter suggest to door history |
| ORWD “stuck on door” | scope = active layer | Retrieve door-scoped evidence |

**Flow:**

```
CaptureService → record.payload { affected_layers, selection_count }
  → ooo_events.payload
  → OrwdDesignBrief.scope_tags (from active layer + history)
  → suggest API ?scope=door_l
```

Layers are **host-specific in Tier 3**, **normalized tags in Tier 1 payload**, **scope filters in Tier 2**.

Later: Revit categories, Illustrator layers — same pattern, different adapter.

---

## Reference image flow

### From Esi `/explore` or web

1. User uploads reference (sketch, photo, Pinterest export).
2. Tier 1: `event_kind=artifact`, store image, link `state_id` / record.
3. Tier 2: brief adds `reference_record_ids`.
4. Tier 2 suggest: candidates cite that artifact as **target intent** (not as fake habit).
5. Tier 3 Rhino: optional Picture sync from same record via Land or import.

### From Rhino Picture

1. User places Picture / background image.
2. Tier 3: capture as artifact record (viewport + picture metadata).
3. Same brief + suggest path as web upload.

**Important:** reference images **steer retrieval and copy**, not auto-geometry. Evidence ids still required. Optional v2: descriptor match sketch ↔ model.

---

## Tier 1 — OOO engine modules to solidify

| Module | Path (target) | Responsibility |
|--------|---------------|----------------|
| **Chronicle contract** | `chronicle-identity.ts`, `echo-host-contract.md` | Ingest shape, ToolRef, lanes, intent |
| **CAD host registry** | `cad-host.ts` | ToolRef, 2d/3d kind, aliases |
| **Chronicle bridge** | `ooo-chronicle-bridge.ts` | Unified timeline, previews |
| **Core record API** | `ooo/` pool | Geometry truth, Land pull |
| **Event ingest** | `POST …/ooo/events` | Idempotent Echo rows |
| **Scope payload** | extend record `payload` | `affected_layers`, `scope_tags`, `file_kind` |

**Infrastructure:**

- Geometry on Core pool; training blobs on Esi `ooo_orwd_*`
- One vault id across machines (`.ooo/config.json`)
- Viewport PNG per moment (already feeds visual suggest grid)

---

## Tier 2 — ORWD product modules

| Module | Path (target) | Responsibility |
|--------|---------------|----------------|
| `orwd-maturity.ts` | new | `learning_phase`, confidence |
| `orwd-brief.ts` | new | Merge intent + references + help_mode |
| `orwd-context.ts` | new | Scope filter, stagnation, active tool |
| `orwd-retrieval.ts` | new | v2 similarity, reference-aware search |
| `orwd-rank.ts` | new | Merge habit + brief + outcomes |
| `orwd-suggest.ts` | exists | Extend with brief + structural fallbacks |
| `orwd-pattern-train.ts` | exists | v0/v1 per vault |
| `ooo-orwd-training.ts` | exists | Persist models + example packs |

**APIs:**

| Endpoint | Purpose |
|----------|---------|
| `GET …/orwd/suggest?tool=&scope=&help_mode=` | Candidates + phase |
| `GET/PUT …/orwd/brief` | Design brief CRUD |
| `GET …/orwd/pattern-model` | Inspect vault model |
| `POST …/orwd/feedback` | Accept/reject (v3) |

---

## Tier 3 — ORWD Rhino wedge

| Module | Path | Responsibility |
|--------|------|----------------|
| `CaptureService` | extend | Layer tags, artifact/Picture capture |
| `HistoryPanel` | extend | Brief UI, suggest thumbs, Land preview |
| `ExploreService` | exists | Safe forward sandbox |
| `LandService` | exists | `previewOnly` for suggest options |
| `OrwdBriefPanel` | new | Text intent + attach reference |
| `EsiPlatformClient` | extend | brief + suggest + feedback APIs |

**Rhino-only UX (not in Tier 2):**

- Picture command integration
- Layer picker → scope
- Viewport capture (already)
- Explore branch naming (`tl_explore_*`)

---

## End-to-end scenario (car door, warm + reference)

1. **Past Echo:** vault has 40 moments — ORWD knows fillet-after-reshape habit (`learning`).
2. **Brief:** user adds sketch of door treatment (artifact record) + text “coupe door”.
3. **Layer:** edits on `Door_L` → scope tag `door_l`.
4. **Help mode:** Rhino + `model` → **3d**.
5. **Suggest:** returns 3 options with thumbs — 2 from past door records, 1 habit completion — all `preview_only`.
6. **Pick:** Land preview on explore → tweak → accept → Echo records on explore branch.
7. **Main:** unchanged.

---

## Build order (recommended)

```
Phase 1 — Tier 1 hardening
  □ Scope fields on chronicle payload (layers, file_kind)
  □ intent + artifact event_kind documented + ingest tested
  □ cadHostKind + lane_key on all connectors

Phase 2 — Tier 2 ORWD core
  □ orwd-maturity + learning_phase on suggest
  □ orwd-brief API
  □ Structural fallbacks (cold start)
  □ help_mode routing in suggest

Phase 3 — Tier 3 Rhino wedge
  □ Layer scope in CaptureService
  □ Brief panel + reference attach (Picture)
  □ Suggest row → Land preview on explore
  □ Thumbnail column from previewUrl

Phase 4 — Intelligence
  □ v1 change-summary scoped by layer
  □ v2 descriptor + reference similarity
  □ v3 accept/reject feedback
```

---

## Principles

1. **OOO engine is host-agnostic** — ToolRef, lanes, intent, chronicle.
2. **ORWD is product logic on Esi** — brief, maturity, suggest, train; no Rhino imports.
3. **Rhino is the first wedge** — proves the stack; Revit/Illustrator reuse Tier 1+2.
4. **Reference images + layers** bootstrap cold start; **Echo history** powers warm start.
5. **2D vs 3D** comes from host + lane + file, not guesswork.
6. **Evidence on every suggestion** — brief and ML inform ranking, never replace `record_id`.
