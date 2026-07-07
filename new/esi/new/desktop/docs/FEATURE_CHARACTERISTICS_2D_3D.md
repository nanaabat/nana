# Esi Desktop feature characteristics for 2D/3D versioning

Use this as the practical checklist for what each UI surface should do, what backend it depends on, and what is live vs partial today.

## Current maturity scale

- `live`: works now with current backend contract
- `partial`: usable, but some capabilities are web-only or stubs
- `blocked`: UI placeholder only; backend/API not ready yet

## OOO memory-layer contract (v1)

OOO is modeled as a memory infrastructure layer where versioning is a subsystem, not the root model.

- **Primitive 1: event backbone**  
  Append-only event stream (`ooo_events` with provenance fallback) captures what happened, by whom, and why.
- **Primitive 2: artifact CAS**  
  Content-addressed artifacts (`sha256`, `canonical_hash`, `semantic_hash`) provide immutable evidence and dedupe.
- **Primitive 3: state views**  
  Moments, staging sets, and branch heads are read/write projections over events and artifacts.
- **Primitive 4: review + merge governance**  
  PRs, checks, approvals, and merge envelopes are policy gates over integration.
- **Primitive 5: replay intelligence**  
  Outcomes, episodes, constraints, and assessments make history interpretable and reusable.

### Mapping old mental model -> memory model

- `staging + commit` -> intent packaging + decision event emission
- `push-merge` -> governed integration of memory branches
- `no overwrite` -> append-only supersession (never destructive replace)
- `content-addressed` -> immutable artifact identity and proof

### API contract signal

Core OOO APIs now return `memory_layer` metadata with:

- `ooo_memory_contract_version`
- `model` (`memory_infrastructure`)
- `surface`
- `primitives`
- `capabilities`

This allows desktop/web surfaces to reason about behavior by memory capability, not endpoint name alone.

## 1) Title Bar

**Surface**: app menu, collaboration buttons, layout/new commit buttons, explorer/terminal toggles, project search, window controls.

**Characteristics (target behavior)**
- Fast navigation and workspace control without leaving current draft.
- Collaboration actions should degrade clearly (signed-out, old version, plan-gated).
- Search should focus project discovery and never interfere with commit writing.
- Window controls must always respond even if other UI logic fails.

**Backend coupling**
- `GET /api/desktop/info` (web version shown in Echo/version UI)
- Sign-in state from desktop auth flow (`/api/desktop/auth/start|exchange|finalize`)
- Project list read model (`GET /api/projects`) for search context

**2D/3D value**
- Keeps lane/versioning workflow one click away (`New commit`, layout sidebar).
- Makes "compare on web" and docs/support access immediate for 2D/3D review tasks.

**Status now**: `live` for controls/search; `partial` for collaboration actions (UI + guardrails, no full team feature pipeline in desktop).

## 2) Task/Tool Bar (top quick actions)

**Surface**: `Layout`, `New commit`, terminal toggle, explorer toggle, back/forward.

**Characteristics (target behavior)**
- Toggle panels should preserve user context (selected project, active tab, draft text).
- Back/forward should map to commit-panel/home workflow, not browser history confusion.
- Explorer and terminal states should be persistent across app restarts.

**Backend coupling**
- None for panel toggles themselves.
- Project/timeline refresh from `GET /api/projects`.

**2D/3D value**
- Rapid switching between timeline selection, lane selection, and commit drafting.
- Supports iterative model/drawing updates without losing flow.

**Status now**: `live` for toggles and persistence; `partial` for terminal (preview shell, no real process host).

## 3) Account + Time Machine Sidebar

**Surface**: account status, project list, refresh, pairing block, open web/sign in actions.

**Characteristics (target behavior)**
- Signed-in state is explicit and trustworthy.
- Project list reflects current server truth and selected project is obvious.
- Pairing should be available only when needed (token exists but no selected project).
- Connection indicator should make backend problems obvious.

**Backend coupling**
- `GET /api/projects`
- `POST /api/desktop/pairing/claim`
- `GET /api/me` (profile label)
- Desktop auth routes (`start/exchange/finalize`)

**2D/3D value**
- Project context is the anchor for all 2D/3D states; wrong project selection causes bad history.
- Pairing ensures desktop commits attach to the correct web project timeline.

**Status now**: `live` for core flows; monitor for edge cases (expired token, missing DB rows).

## 4) Commit Bar / Commit Panel (core versioning surface)

**Surface**: tabbed commit drafts, commit body, lane selector, OOO selector, file pickers, push action, commit status.

**Characteristics (target behavior)**
- Multi-draft tabs allow parallel ideas without data loss.
- Lane assignment is mandatory and visible (`model`, `drawings`, `presentation`, `other`).
- File contract is strict: primary required, preview optional.
- Clear preconditions: signed in + project selected before push.
- Commit feedback must be immediate and recoverable on failure.

**Backend coupling**
- `POST /api/projects/:id/states` (primary commit write path)
- Payload fields for 2D/3D lineage:
  - `commit_message`
  - `lane_key`
  - `parent_state_id` (when selected)
  - `lineage_type` (`continues|derived_from|restores|forks_from`)
  - `primary_file`, optional `preview_file`
- `GET /api/projects/:id/states` for downstream timeline/history read

**2D/3D value**
- This is the main MVP engine for both 2D and 3D versioning today.
- Lane + lineage provides structure for branching, restore, and compare intent even before native 3D checkpoints.

**Status now**: `live` for commit upload and lane; `partial` for deeper 2D/3D semantics (sheet-native and model-native metadata still limited).

## 5) Explorer / Toggle Panel

**Surface**: explorer subviews (`No folder`, `Outline`, `Timeline`), command rows (`lane`, `2d`, `3d`, `compare`, `refresh`, `history`).

**Characteristics (target behavior)**
- Commands should always state capability truth (`live`, `partial`, `blocked`), never pretend implemented behavior.
- `lane`, `commit`, and `refresh` should jump directly to actionable flows.
- Blocked items must point users to web fallback or roadmap context.

**Backend coupling**
- `GET /api/projects` for refresh-driven timeline/project updates.
- Web fallback for compare/history workflows.

**2D/3D value**
- Serves as the discoverability layer for 2D/3D concepts (lane, compare, history).
- Helps users adopt correct workflow before full native 3D tools exist.

**Status now**: mixed (`live` lane/refresh/commit, `partial` compare/2d, `blocked` 3d/history filter).

## 6) Bottom Panel ("Terminal")

**Surface**: docked terminal area with tabs/actions (`new`, `kill`, collapse/close), resize.

**Characteristics (target behavior)**
- Should behave as an auxiliary workflow panel, not required for core versioning.
- Resizing/state persistence should be stable.
- If terminal is preview-only, labels must be explicit.

**Backend coupling**
- None for current preview.

**2D/3D value**
- Future: local CAD/BIM pipeline hooks and automation logs.
- Current: mostly contextual UI familiarity; not part of required 2D/3D commit success.

**Status now**: `partial` (preview only).

## 7) Status Bar + Info Strip

**Surface**: moments count, folder hint, active lane, draft label, web version text, error/warn counters, sign-out.

**Characteristics (target behavior)**
- Lane and draft labels should always match active tab state.
- Web version text must reflect deployment health (`published`, `unavailable`, `base not configured`).
- Moments count should update after commit operations and refreshes.
- Should provide confidence, not noise.

**Backend coupling**
- `GET /api/desktop/info` (version/release metadata)
- `GET /api/projects` and commit history model for moment count

**2D/3D value**
- Quick confirmation that user is committing to the intended lane and environment.
- Reduces versioning mistakes during rapid 2D/3D iteration.

**Status now**: `live` for lane/draft/version labels; error/warn counters are UI placeholders.

## 8) Release/update surfaces (required for reliable rollout)

**Surface**: startup web-base resolution, updater feed route usage, download route consistency.

**Characteristics (target behavior)**
- Installed app must never silently fall back to localhost.
- Test and main installers must embed channel-correct web base URL.
- Update feed, installer, and blockmap must stay in parity.

**Backend coupling**
- `GET /api/desktop/info`
- `GET /api/desktop/updates/windows/[...asset]`
- `GET /api/desktop/download/windows`
- CI env: `TEST_ESI_WEB_BASE_URL`, `MAIN_ESI_WEB_BASE_URL`

**2D/3D value**
- Keeps all users on compatible desktop builds that understand current lane/lineage behavior.

**Status now**: `live` with CI checks and local preflight scripts.

## 9) Surface inventory matrix (controls -> handler -> backend -> status)

Use this matrix when deciding what to fix first. Status values:
- `works`
- `works_with_limits`
- `not_working`

| Surface | Control(s) | Handler(s) | Backend dependency | Current status | Expected behavior (user action -> result -> fallback) |
|---|---|---|---|---|---|
| Title bar window controls | `winMin`, `winMax`, `winClose`, double-click drag area | `bindWindowControls()`, `refreshTitlebarMaximizeState()` | none | `works` | Click should always minimize/maximize/close; if IPC fails, button remains no-op but must never crash renderer. |
| Title bar collaboration | `btnTitlebarInvite`, `btnTitlebarTeamChat` | `handleTitlebarInvite()`, `handleTitlebarTeamChat()`, `updateCollabTitlebarChrome()` | sign-in state + min desktop version gate | `works_with_limits` | Click should explain why unavailable (signed out/version/plan) and route to web context where needed. |
| Title bar quick actions | `tbLayout`, `tbNewCommit`, `tbBookHome`, `tbBookExplorer`, `tbNavBack`, `tbNavFwd` | `toggleLayoutSidebar()`, `openCommitPanel()`, `toggleBottomTerminal()`, `toggleExplorerBookSidebar()`, menu actions | `GET /api/projects` indirectly | `works_with_limits` | Toggle/open actions should preserve draft state; terminal is preview-only so actions must state "preview/soon" when applicable. |
| Title search | `tbSearch` | `initTitleSearchBehavior()` | local project list cache (`state.projects`) | `works_with_limits` | Typing should filter recent projects; when commit textarea focused search should collapse and not steal focus. |
| Account sidebar auth | `btnSidebarSignIn`, `btnOpenWeb`, modal `btnStartSignIn`, `btnFinishDesktopConnect` | sign-in flow (`sidebarStartSignInFlow()`, auth polling) | `POST /api/desktop/auth/start|exchange|finalize`, `GET /api/desktop/info` | `works_with_limits` | Start sign-in opens browser; **Finish connecting** reopens the handoff URL if already signed in on the web. |
| Project timeline list | `projectTimelineList`, `btnRefreshProjects`, search box | `refreshProjectList()`, `renderProjectList()`, `selectWebProject()` | `GET /api/projects` | `works` | Refresh should pull projects and allow selection; if API fails, show actionable error text in status. |
| Pairing block | `pairingCode`, `btnClaimPairing` | pairing claim handler | `POST /api/desktop/pairing/claim` | `works` | Claim code should bind project and hide pairing prompt; invalid/expired codes should return clear feedback. |
| Commit tabs | `commitTabs`, `btnHeaderTabAdd`, tab close buttons | `renderCommitTabs()`, `addCommitTab()`, `closeTab()`, `selectTab()` | none | `works` | Tabs should persist drafts, support multi-draft flow, and never drop text on switch/close. |
| Commit metadata controls | `laneKey`, `oooVersion`, `btnChooseFolder`, `folderPicker` | `setActiveLane()`, `updateLaneStatus()`, folder helpers | lane data to states API; local folder metadata | `works_with_limits` | Lane changes should reflect instantly in status bar; OOO should persist in draft and remain optional for backend interpretation. |
| Commit file pickers | `btnPickPrimary`, `btnPickPreview`, `primaryFile`, `previewFile`, `filesCountLabel` | picker bindings + `updateFilesCountLabel()` | `POST /api/projects/:id/states` upload payload | `works` | Primary file is required; preview optional; counts/status should update immediately. |
| Commit submission | `btnCreateCommit`, `Ctrl/Cmd+Enter` | `handleCreateCommit()` | `POST /api/projects/:id/states` | `works` | Valid commit should create a new state and update history list; if blocked by auth/project missing, show guidance text. |
| Commit assist actions | `btnComposerUndoAll`, `btnComposerKeepAll`, `btnComposerReview`, `/help /lane /2d /3d` | composer action handlers, `handleComposerSlashEnter()` | mostly local; compare/history fallback to web | `works_with_limits` | Actions should guide user without false promises; blocked slash commands must explain fallback path. |
| Explorer panel commands | `lane`, `2d`, `3d`, `compare`, `refresh`, `history` rows | `initExplorerSidebarUi()`, command registry | `GET /api/projects` + web fallback | mixed: `lane/refresh/commit/compare`=`works` (compare = vault inspector OOO strip), `2d`=`works_with_limits`, `3d/history`=`not_working` | Click should either execute now or explain why blocked and where to continue (usually web). |
| Explorer timeline mini tools | `btnExplorerTimelineRefresh`, `btnExplorerTimelineFilter`, `btnExplorerTimelineMore` | explorer toolbar click handlers | refresh hits `GET /api/projects`; filter/more mostly UI messages | `works_with_limits` | Refresh should work now; filter/more should stay explicitly "coming soon" until backend/UI support lands. |
| Bottom terminal panel | `btnBottomTerminalNew`, `btnBottomTerminalKill`, collapse/close + resize | `toggleBottomTerminal()`, panel resize helpers | none currently | `works_with_limits` | Open/close/resize should persist; new/kill must remain clearly labeled as preview actions. |
| Info strip | `statusMoments`, `statusFolderHint` | `updateMomentsCount()`, folder picker trigger | moments from local list derived from API-driven history | `works_with_limits` | Count should track current timeline view; folder hint click should open folder picker reliably. |
| Status bar | `statusLane`, `statusDraftLabel`, `desktopVersion`, `statusErrCount`, `statusWarnCount`, `btnSignOut` | `updateLaneStatus()`, `setStatusDraftFromFolder()`, `refreshDesktopInfo()`, sign-out flow | `GET /api/desktop/info`, auth routes | `works_with_limits` | Lane/draft/version should remain truthful; error/warn counters are placeholders and should not imply real diagnostics yet. |
| Release/update runtime | startup web base, update feed resolution | main-process `getWebBaseUrl()`, updater setup | `/api/desktop/info`, `/api/desktop/updates/windows/[...asset]`, `/api/desktop/download/windows` | `works` | Packaged app must use configured host, not localhost fallback; missing base should surface clear non-configured state. |

---

## MVP definition that "works well" for now

Ship with these guarantees:

1. Sign-in + project selection + pairing are reliable.
2. Commit upload with lane metadata is reliable.
3. Timeline/state retrieval is reliable.
4. Version/update routes are healthy and channel-correct.
5. 2D/3D specialized commands are honestly marked partial/blocked with web fallback.

This gives a coherent 2D/3D versioning MVP without pretending native 3D checkpoint tooling is complete.

## Next highest-impact upgrades

1. **2D enrichment** (`partial -> live`): add sheet/layout/revision metadata fields to commit payload and web timeline filters.
2. **3D baseline** (`blocked -> partial`): add model checkpoint metadata (model file fingerprint, view set, layer snapshot) to states.
3. **Compare in desktop** (`partial -> live`): vault inspector **OOO Chronicle compare** shows Past / Present / Difference (same color semantics as web) when two commits include the selected path and signed image previews exist; lane-wide filters still roadmap.
4. **History by lane in desktop** (`blocked -> live`): filter and scrub timeline by lane and lineage.
5. **Real terminal integration** (`partial -> live`): optional local tooling bridge for advanced CAD/BIM workflows.

## OOO preview generation phases (desktop + server)

This is the execution plan for automatic 2D/3D previews and visual diff without asking users to place cameras manually.

### Preview contract (required before format work)

All generators (desktop and server) must emit the same contract:

- `preview_manifest.json` fields:
  - `schema_version`
  - `source_file`
  - `source_hash`
  - `lane_key`
  - `generator` (`desktop-native`, `desktop-fallback`, `server-worker`)
  - `views[]` (`id`, `projection`, `camera_id`, `image_path`, `width`, `height`)
  - `bbox` (when available)
  - `created_at`
- Output images:
  - list thumbnail (`thumb.webp`)
  - compare image(s) (`preview_front.png`, etc.)
- Status fields for UI and retries:
  - `pending`, `ready`, `degraded`, `failed`

### Phase 0 - foundation (must ship first)

1. Add preview metadata columns/JSON in state read model.
2. Add async preview job queue contract (`enqueue -> processing -> done/failed`).
3. Add desktop watcher trigger: file changed in bound folder queues preview regeneration for staged/committed assets.
4. Add compare UI readiness rules:
   - show previous/current when both previews exist
   - show "preview pending" while workers run
   - **Past vs present color semantics (web Chronicle + shared tokens):**
     - **Past** (older state) is framed with rose/coral (`--esi-compare-past-border`); **Present** (newer) with emerald (`--esi-compare-present-border`).
     - The **difference** column uses a client-side pixel map: **addition**-leaning change → green (`--esi-compare-addition`), **deletion**-leaning → red (`--esi-compare-deletion`), other material change → amber (`--esi-compare-replaced`). Unchanged areas read as dark neutral.
     - Same legend applies to aligned multi-view rows and turntable when both URLs load; if CORS blocks canvas readback, the UI falls back to side-by-side only with the legend still visible.
     - **Desktop (OOO)**: vault inspector mounts the same three-column Past / Present / Difference strip for the selected file when Chronicle returns two qualifying commits and signed raster previews (`hydrateVaultOooCompare` in `new/desktop/src/renderer/renderer.js`).

### Phase 1 - universal interchange formats (live first)

Scope:

- 3D: `obj`, `fbx` (primary)
- 2D: `pdf` (primary)

Implementation:

- Desktop path: headless Blender for `obj/fbx`; local PDF raster for sheets.
- Server path: worker container with same camera recipes and output dimensions.
- Deterministic camera presets:
  - 3D: front/side/top + one perspective
  - 2D: page-fit with fixed DPI and padding

Success criteria:

- Same asset gets visually stable previews on desktop and server.
- Compare view shows meaningful before/after deltas.

### Phase 2 - Adobe formats and image-native assets

Scope:

- `psd`, `ai`, `indd` (with realistic fallbacks)

Implementation:

- PSD: flatten to preview via library pipeline (desktop/server).
- AI: prefer PDF-compatible extraction; fallback to embedded raster when needed.
- INDD: primary path is exported PDF then rasterized; if no PDF export is available, mark `degraded` with guidance.

Success criteria:

- Adobe-origin assets always produce at least one timeline preview, even if degraded.

### Phase 3 - CAD/BIM native workflow adapters

Scope:

- `3dm` (Rhino), `dwg` (AutoCAD), `rvt` (Revit)

Implementation:

- Rhino (`3dm`):
  - desktop-native adapter when Rhino toolchain is present
  - fallback mesh extraction + Blender render when only geometry is available
- AutoCAD (`dwg`):
  - converter/export path to PDF or mesh representation
- Revit (`rvt`):
  - export bridge to interchange (`fbx/ifc` or PDF) then reuse Phase 1 pipeline

Success criteria:

- Native CAD/BIM files generate previews without requiring user camera interaction.
- If native adapter unavailable, pipeline still produces explicit degraded preview status.

### Phase 4 - diff quality and trust

1. Add camera-lock hash in manifest so before/after comparison is guaranteed same framing.
2. Add visual diff modes:
   - side-by-side
   - swipe
   - optional heatmap overlay for changed pixels
3. Add geometry-level change hints for 3D when available (bbox/face count/hash deltas).

Success criteria:

- Designers can trust that apparent differences are from file changes, not camera drift.

### Phase 5 - production hardening (scale + reliability)

1. Retry/backoff policy for failed preview jobs.
2. Storage lifecycle policy for previews (tiered retention).
3. Rate limits and dedupe by `source_hash` to avoid duplicate generation.
4. Telemetry:
   - preview generation latency by format
   - failure rates by adapter
   - degraded fallback rates by toolchain

Success criteria:

- Preview generation remains reliable under real project load and mixed file ecosystems.

### Format coverage matrix (target)

| Format/tool | Primary path | Fallback path | Target phase |
|---|---|---|---|
| `obj`, `fbx` | Blender deterministic renders | server worker render | Phase 1 |
| `pdf` | rasterize page-fit at fixed DPI | server raster fallback | Phase 1 |
| `psd` | flatten to preview | image extraction fallback | Phase 2 |
| `ai` | PDF-compatible render | embedded raster/degraded | Phase 2 |
| `indd` | export to PDF then raster | degraded with guidance | Phase 2 |
| `3dm` (Rhino) | desktop native adapter | mesh/fallback render | Phase 3 |
| `dwg` (AutoCAD) | export/convert then render | degraded with metadata only | Phase 3 |
| `rvt` (Revit) | export bridge to interchange | degraded with metadata only | Phase 3 |

### Format capability matrix (current vs design-native target)

This matrix defines what is **acceptable now** vs what must be built to avoid code-style Git behavior for design files.

| Format | Current merge capability | Current risk | Design-native target | Merge gate now |
|---|---|---|---|---|
| `obj` | object-group aware auto-merge + human fallback | medium | object-id + transform semantic merge | allow with review |
| `fbx` | file-level conflict envelope, side-pick resolution | medium/high | semantic node graph merge | warn + human review |
| `pdf` | page/image preview compare, file-level merge choices | medium | sheet/object semantic diffs | warn + human review |
| `psd` | preview-first, binary-level merge choices | high | layer-aware semantic merge | warn + human review |
| `ai` | preview-first, binary-level merge choices | high | artboard/layer semantic merge | warn + human review |
| `indd` | preview-first, binary-level merge choices | high | story/frame semantic merge | warn + human review |
| `3dm` | binary conflict + choose side | very high | Rhino object graph semantic merge | **human-required gate** |
| `rvt` | binary conflict + choose side | very high | Revit element/family semantic merge | **human-required gate** |
| `dwg`/`dxf` | binary conflict + choose side | very high | CAD entity semantic merge | **human-required gate** |

### PR design checks policy (effective immediately)

Every pull request should carry design-native checks before merge:

1. `visual_preview_readiness`
   - source and target heads must have preview status (`ready` or `degraded`) for trustworthy visual review.
2. `format_capability_gate`
   - formats with limited semantic support (`3dm`, `rvt`, `dwg`, `dxf`, unknown binary) are flagged as blocking for auto-merge style confidence.
3. `merge_envelope_risk`
   - high-risk/conflict-heavy envelopes require explicit human resolution and review.

This avoids false confidence from code-style merge success when 3D/2D geometry may still be invalid.

## Prioritized implementation backlog (from this audit)

### P0 - workflow blockers (must be stable first)
1. Harden auth/project/commit path UX truth:
   - Ensure every blocked submit state produces explicit, actionable text in `commitStatus`.
   - Keep pairing visibility + project selection transitions deterministic.
2. Ensure timeline freshness after writes:
   - After commit success, always refresh/reflect state list and moments count.
3. Keep status surfaces truthful:
   - Standardize non-configured/unavailable messages for web base and API outages.

### P1 - truthfulness and guardrails
1. Convert remaining misleading buttons to explicit guarded states:
   - Explorer filter/more, terminal new/kill, collaboration actions.
2. Unify `works_with_limits` messaging:
   - same wording pattern: "available now", "web fallback", "coming soon".

### P2 - 2D value lift (`partial` -> `live`)
1. Add 2D-specific metadata fields to commit payload/storage (sheet, layout, revision tags).
2. Expose 2D filters in timeline UI (desktop and/or web deep link with preselected lane).

### P3 - 3D baseline (`not_working` -> `works_with_limits`)
1. Add minimal 3D checkpoint metadata path (model fingerprint, view snapshot pointer).
2. Convert `3d` command from blocked to guided partial flow with explicit saved metadata.

### P4 - platform polish
1. Replace terminal preview with real process host (optional for MVP but valuable for pro workflows).
2. Replace status error/warn placeholders with real diagnostics source or hide until real.

## Esi-test acceptance checklist (bars/panels + core flow)

Run this before approving desktop-related staging merges.

1. **Title bar controls**
   - Minimize/maximize/restore/close all respond.
   - Layout/explorer/terminal toggles preserve panel state and do not drop draft text.
2. **Auth + account sidebar**
   - Sign-in flow completes and account label updates.
   - Sign out clears token-dependent UI and disables commit submit.
3. **Project timeline/pairing**
   - Refresh loads projects from API.
   - Selecting project enables commit path.
   - Pairing claim works for valid code; invalid code shows clear error.
4. **Commit panel**
   - Create tab, switch tabs, close tab preserves draft text.
   - Lane change updates status lane indicator.
   - Primary file required validation works.
   - Submit creates state successfully and updates recent/moments indicators.
5. **Explorer panel**
   - `lane`, `refresh`, `commit` actions behave as live.
   - `2d`, `compare`, `3d`, `history` display correct partial/blocked guidance.
6. **Status/info surfaces**
   - `desktopVersion` reflects web info or explicit unconfigured message.
   - `statusDraftLabel` and folder hint remain accurate after folder/project changes.
7. **Release/update contract**
   - `npm run desktop:preflight:test` passes.
   - CI release gates pass for staging build.

## OOO beta documentation (read when starting 2D/3D checkpoints)
- [OOO Versioning Strategy](../../../docs/ooo-versioning-strategy.md) (Git-inspired mental model for creatives)
- [OOO Technical Architecture](../../../docs/ooo-technical-architecture.md) (data model, API contracts, conflict policy)
- [OOO Beta Team Playbook](../../../docs/ooo-beta-team-playbook.md) (how to run the architecture competition beta)
- [OOO Content-Addressing Spec](../../../docs/ooo-content-addressing-spec.md) (hash identity, dedupe, integrity, CAS rollout)

## OOO content-addressing (build contract)

This is the implementation direction for keying 2D/3D objects in OOO:

- Identity key is content hash (`sha256`) of bytes, not filename/path.
- `source_relative_path` is persisted as context for branch attribution and review UX.
- Deduplication is exact content-based (`hash_algo + blob_hash + byte_size`).
- Future phases add `canonical_hash` (normalized data) and `semantic_hash` (compare intelligence).

Build phases and schema/API details live in:
- [`docs/ooo-content-addressing-spec.md`](../../../docs/ooo-content-addressing-spec.md)

## OOO branching for 2D/3D: cheap pointers + hardening

Cheap pointers are the correct base model for OOO 2D/3D versioning:

- A branch is a pointer to a state id (`branch_pointers[branch] = state_id`).
- Creating a branch copies only the pointer (no file duplication).
- Switching branch changes active pointer context.
- Commit on branch uses branch head as parent and moves only that branch head.

This is efficient for large CAD/DCC files and supports safe experimentation. However, 2D/3D workflows have edge cases where pointer-only behavior must be hardened with validation, metadata, and preview guarantees.

### Edge-case test matrix (must pass)

Use this as the acceptance suite for OOO branching reliability.

1. **Initial branch state**
   - Fresh bind creates `main` with `branch_pointers.main = null`.
   - First commit on `main` succeeds with no parent and then sets `main` head.

2. **Branch create from active head**
   - Create `option-a` while on `main` at commit `A`.
   - Verify `option-a` head equals `A`, `main` still equals `A`.
   - No file copy, no folder duplication, no storage growth spike.

3. **Independent branch movement**
   - Commit on `option-a` to create `B`.
   - Verify `option-a -> B`, `main -> A` unchanged.
   - Commit on `main` to create `C`; verify `main -> C`, `option-a -> B` unchanged.

4. **Parent linkage correctness**
   - Every commit on branch includes `parent_state_id = current branch head` (when head exists).
   - `lineage_type` should be `continues` for same-branch commit chain.

5. **First commit lineage on new branch**
   - Optional hardening target: first commit after branch creation can be labeled `forks_from`.
   - Verify chronology and compare UI still treat branch histories correctly.

6. **Switching branches under active draft**
   - Draft text, lane, OOO model, and files remain intact.
   - Only branch context changes; no accidental commit to previous branch.

7. **Deleted/missing pointer in config**
   - Remove a branch pointer manually from `.ooo/config.json`.
   - App should recover by initializing missing pointer as `null` and continue safely.

8. **Corrupt config JSON**
   - Break `.ooo/config.json` syntax.
   - App should fallback safely, avoid crashes, and show actionable status.

9. **Branch names with invalid characters**
   - Reject names with slashes, backslashes, `..`, or empty names.
   - Ensure status message explains why.

10. **Branch root + pointer mismatch**
    - Branch has `scan_root` for subfolder but pointer from another branch.
    - Commit should still form valid lineage; UI should clearly indicate branch root and head.

11. **Concurrent config writes**
    - Two rapid actions: create branch + switch branch + commit.
    - Ensure last write wins deterministically and no pointer is dropped.

12. **Offline or API failure during commit**
    - Upload fails after pointer read.
    - Branch pointer must not advance on failed commit.

13. **Commit success but pointer update failure**
    - Simulate commit created on server but local config write fails.
    - App should warn and offer/attempt pointer reconciliation on next refresh.

14. **Cross-device consistency**
    - Commit on web/another desktop branch head.
    - Local desktop should detect stale pointer and reconcile to latest known branch head.

15. **Rename/move file in branch**
    - Detect as rename/move (not delete+add when possible).
    - Compare and history still connect branch lineage and previews correctly.

16. **Binary-heavy 3D state**
    - Large `fbx/obj/3dm/rvt` commit on branch.
    - Pointer move remains instant; preview job queues and statuses update correctly.

17. **2D multi-sheet revisions**
    - Commit `pdf/dwg/ai/indd` revisions across branches.
    - Ensure sheet-fit previews and timestamps map to correct branch state.

18. **Native preview override vs worker preview**
    - Desktop native preview uploaded after commit; worker also runs.
    - Ensure conflict policy is deterministic (native preferred or latest successful by policy).

19. **Branch compare correctness**
    - Compare two states from different branches.
    - Canonical views (`iso/front/side/top`) and turntable map to selected states only.

20. **Deleted branch safety**
    - Delete non-active branch pointer.
    - States remain intact; active branch unaffected; no data deletion.

21. **Main branch protection policy**
    - Optional: block direct delete of `main` pointer and root.
    - Optional: enforce merge review before fast-forwarding `main`.

22. **Time-travel restore**
    - Restore old state on branch (`restores` lineage).
    - Next commit continues from restored head without breaking chain.

23. **Fork import and branch pointer seed**
    - New vault fork should seed `main` pointer safely.
    - No accidental carry-over of private branch pointers unless intended.

24. **Preview cache dedupe by source hash**
    - Same binary on two branches should reuse preview artifacts where valid.
    - Branch pointer changes must not duplicate expensive renders unnecessarily.

25. **Security + permissions**
    - Collaborator mode should respect owner policies for branch/merge actions.
    - Unauthorized pointer writes are blocked server-side when centralized later.

### Where cheap pointers alone are not enough (OOO upgrades)

1. **Pointer reconciliation protocol**
   - Add branch-head reconciliation endpoint or metadata sync during `GET /states`.
   - Prevent silent drift between local `.ooo/config.json` and server truth.

2. **First-commit branch semantics**
   - On first commit from new branch, set `lineage_type = forks_from`.
   - Improves Chronicle branch visualization and merge traceability.

3. **Branch-aware preview manifests**
   - Include `branch_name` and `branch_head_state_id` in preview job manifest for auditability.

4. **Optimistic pointer lock/version**
   - Add config version/etag to reduce lost updates during rapid local actions.

5. **Branch policy rules**
   - Optional protection for `main` (review gate, merge-only moves, no direct pointer rewrites).

6. **Large-file branch ergonomics**
   - Add explicit warnings for huge assets and queue status so pointer move feels instant while heavy jobs run async.

7. **Rename/move identity map**
   - Track file identity via content hash + path history to improve 2D/3D diffs across branch experiments.

## Time Machine core (Event Schema v1 + replay APIs)

OOO now needs a first-class event backbone so history is replayable as process, not only snapshots.

### Event schema v1

- Table: `ooo_events`
- Purpose: normalize intent/action/review/decision/merge events across 2D/3D tools.
- Core fields:
  - `event_kind`: `intent|action|artifact|review|decision|merge|replay_marker|agent_task`
  - `event_name`: stable event label (`commit_state`, `restore_state`, etc.)
  - `intent`: optional human/agent intent text
  - `payload`: structured event details
  - `source_tool`, `source_tool_version`, `adapter_version`
  - `happened_at` for temporal replay order

### Replay endpoints (project-scoped)

- `GET /api/projects/:id/replay/moments`
  - snapshot-oriented state timeline (best for quick scrubbing)
- `GET /api/projects/:id/replay/events`
  - event stream (best for process playback)
- `GET /api/projects/:id/replay/decisions`
  - decision-focused feed (reviews, commits, merges, restores)
- `GET /api/projects/:id/replay/outcomes`
  - consequence feed (success/failure/regression/blocked/rejected with impact scope)
- `GET /api/projects/:id/replay/episodes`
  - narrative compression feed (exploration/convergence/detailing/validation/release/regression)
- `GET/POST /api/projects/:id/constraints`
  - active constraint environment and constraint ingestion

### Current ingestion status

- Commit and restore now emit OOO events (`decision` kind).
- Replay endpoints fallback to `provenance_events` if `ooo_events` is not yet migrated.
- PR review/merge decisions are included in decision replay.

This keeps Time Machine useful now while enabling richer cross-tool adapters later.

### Additional design-memory properties now modeled

To avoid code-native drift, OOO now formalizes:

1. **Canonical unit hints**
   - `ooo_events.change_unit_type` and `change_unit_label` store domain-level change abstraction.
2. **Confidence and ambiguity**
   - `ooo_events.confidence_status` + `ambiguity_note` support inferred/uncertain/conflicting links.
3. **Constraint environment**
   - `ooo_constraints` records pressure context (cost/perf/safety/schedule/etc.) at project/state scope.
4. **Multi-perspective review memory**
   - `ooo_event_assessments` captures actor perspective + normalized concern class.
5. **Failure memory and consequences**
   - `ooo_outcomes` stores rejected/failed/regression outcomes, not only success paths.
6. **Narrative compression**
   - `ooo_narrative_episodes` supports phase-level replay for long projects.

This is the bridge from snapshot history to consequence-aware design memory.
