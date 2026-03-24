# Esi Desktop feature characteristics for 2D/3D versioning

Use this as the practical checklist for what each UI surface should do, what backend it depends on, and what is live vs partial today.

## Current maturity scale

- `live`: works now with current backend contract
- `partial`: usable, but some capabilities are web-only or stubs
- `blocked`: UI placeholder only; backend/API not ready yet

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
| Explorer panel commands | `lane`, `2d`, `3d`, `compare`, `refresh`, `history` rows | `initExplorerSidebarUi()`, command registry | `GET /api/projects` + web fallback | mixed: `lane/refresh/commit`=`works`, `2d/compare`=`works_with_limits`, `3d/history`=`not_working` | Click should either execute now or explain why blocked and where to continue (usually web). |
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
3. **Compare in desktop** (`partial -> live`): first pass on lane-aware state comparison UI.
4. **History by lane in desktop** (`blocked -> live`): filter and scrub timeline by lane and lineage.
5. **Real terminal integration** (`partial -> live`): optional local tooling bridge for advanced CAD/BIM workflows.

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
