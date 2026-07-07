# OOO Technical Architecture Spec (Desktop + Web)

**Working technical spec for a beta.** Deadline target: **Tuesday (2026-03-10)**.

This document describes:
- **OOO as the ESI platform contract** — the infrastructure spine (states, CAS, events, staging, merge, previews); see §0.5.
- The canonical versioning objects (what a "state" is, what a "file attachment" is).
- The Git/GitHub-inspired **mental model only** (no runtime dependency on Git; Chronicle / OOO tables and APIs are the source of truth).
- How OOO codename tiers fit into the data model.
- Desktop <-> Web sync expectations.
- Divergence/conflict policy for multi-device and multi-contributor work.

## 0) Guiding constraints (important)
- We store **full binaries per checkpoint** (not semantic diffs). This makes restore reliable.
- We support compare via **previews + metadata**, not via binary diffing.
- We do **not auto-merge creative binaries**. "Merge" is an explicit human decision that results in a new checkpoint (new state).

Relevant planning docs:
- [`new/esi/docs/esi-mvp-state-versioning-restore-and-compare.md`](new/esi/docs/esi-mvp-state-versioning-restore-and-compare.md)
- [`new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md`](new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md)
- [`new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md`](new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md)
- [`docs/ooo-content-addressing-spec.md`](ooo-content-addressing-spec.md)

## 0.5) OOO as the ESI platform contract (infrastructure spine)

**OOO is not a sidecar feature.** It names the subsystem that implements what ESI must have to work as a platform, without delegating history or authority to Git.

### What the infrastructure must provide

| Need | OOO / ESI answer (conceptual) | Where it lives (implementation pointers) |
|------|------------------------------|----------------------------------------|
| Identity & access | Projects, owners, collaborators; server-enforced reads/writes | Supabase RLS on `projects` and related tables; API surface [`new/esi/app/api/projects/route.ts`](new/esi/app/api/projects/route.ts) |
| Content-addressed bytes | Dedupe, integrity, storage paths keyed by hash | `state_files`, CAS objects; [`new/esi/docs/ooo-content-addressing-spec.md`](new/esi/docs/ooo-content-addressing-spec.md), [`new/esi/lib/db/states.ts`](new/esi/lib/db/states.ts) |
| Timeline & versions | Commits as `states` rows; branches/lanes; optional `ooo_version` tier | `POST/GET /api/projects/:id/states`, `createCommitState` in [`new/esi/lib/db/states.ts`](new/esi/lib/db/states.ts) |
| Staging → commit | Batch work then one atomic commit (Git-index analogy, not Git) | `ooo_staged_sets`; [`new/esi/app/api/projects/[id]/staging/[setId]/commit/route.ts`](new/esi/app/api/projects/[id]/staging/[setId]/commit/route.ts) |
| Audit & narrative | Who did what, when, and why | `ooo_events`, `provenance_events` (see [`new/esi/supabase/migrations/`](new/esi/supabase/migrations/) and [`new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md`](new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md)) |
| Concurrency & merge | Explicit merge and branch semantics for collaboration | OOO merge DAG / requests in [`new/esi/supabase/migrations/`](new/esi/supabase/migrations/); policy in [`new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md`](new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md) |
| Reviewable derivatives | Previews and workers so commits are inspectable, not opaque uploads | Preview pipeline / `state_preview_jobs` (migrations); worker routes as deployed |

### Operating principles

1. **Single spine.** User-visible history and collaboration are reflected in **`states`**, **state files / CAS**, and **events** — not in a parallel Git repository.
2. **APIs are the contract.** Valid transitions (commit, restore, staging commit, merge, preview) go through **documented HTTP routes**; desktop and web are clients of the same contracts.
3. **Git at the edge only (optional).** Import/export or team tooling may talk to Git **outside** ESI; the product does not require Git for vault metadata, timelines, or commit counts.

This section is the **north star** for prioritizing OOO work: extend and harden these capabilities before adding features that bypass them.

## 1) Canonical data model (what we version)

### 1.1 Project (Git repo analogue)
A **Project** is the stable container (Git repo analogue):
- Id is stable.
- Timeline is the list of states.
- "Which file is currently active" is tracked by a single `current=true` state pointer.

Implemented server read/write:
- `GET /api/projects` (list projects for current user)
  - [`new/esi/app/api/projects/route.ts`](new/esi/app/api/projects/route.ts)
- `POST /api/projects` (create project)
  - [`new/esi/app/api/projects/route.ts`](new/esi/app/api/projects/route.ts)

### 1.2 State (Git commit analogue)
Each **State** is one checkpoint. It corresponds to a Git commit.

In MVP terms, each successful commit creates a **new row** in `states` and **never deletes or overwrites** history:
- `parent_state_id` (optional; indicates what the author believed they were continuing from)
- `lineage_type` (`continues|derived_from|restores|forks_from`)
- `current` boolean (the "head" pointer for the timeline)

Implemented commit creation (web/manual + desktop upload):
- `POST /api/projects/:id/states`
  - [`new/esi/app/api/projects/[id]/states/route.ts`](new/esi/app/api/projects/[id]/states/route.ts)

Implemented timeline read:
- `GET /api/projects/:id/states`
  - [`new/esi/app/api/projects/[id]/states/route.ts`](new/esi/app/api/projects/[id]/states/route.ts)

Implemented restore (mark current):
- `POST /api/states/:id/restore`
  - [`new/esi/app/api/states/[id]/restore/route.ts`](new/esi/app/api/states/[id]/restore/route.ts)

### 1.3 State files (what we actually restore/compare)
A **StateFile** is the immutable blob attached to a state:
- `storage_path` and `original_filename`
- `sha256` and `mime_type`
- `artifact_role`: currently used to distinguish:
  - `primary` = restore source
  - `preview` = compare/visual review source

Implemented state file storage behavior:
- [`new/esi/lib/db/states.ts`](new/esi/lib/db/states.ts)

### 1.4 Content-addressing (CAS) contract for 2D/3D

OOO will use content-based identity as the canonical storage primitive.

- `blob_hash` (`sha256`) = exact bytes identity, integrity, and dedupe key.
- `canonical_hash` (phased) = normalized-content identity for noisy export formats.
- `semantic_hash` (phased) = compare/merge intelligence fingerprint.

Path and filename are context, not identity:
- persist `source_relative_path` for attribution and UX,
- key actual content by hash.

Full build contract and rollout:
- [`docs/ooo-content-addressing-spec.md`](ooo-content-addressing-spec.md)

## 2) OOO integration: how model version names fit technically

OOO codenames are **model version names**. The UI currently exposes:
- `Layer` (mapped to backend `lane_key`): `model|drawings|presentation|other`
- `OOO` model version name (stored per tab, sent on push as multipart field `ooo_version`)

See:
- [`new/esi/new/desktop/docs/OOO.md`](new/esi/new/desktop/docs/OOO.md)

### 2.1 OOO model version names (current UI)
Stored/selected values today:
- `moment`, `echo`, `trace`, `snapshot`, `arc` (legacy `chronicle` → `arc`)

### 2.2 MVP requirement (beta): persist selected model version into State rows
Right now, the desktop UI sends `ooo_version` as a multipart field, but the server commit contract (`POST /api/projects/:id/states`) currently only uses:
- `commit_message`
- `lane_key`
- `parent_state_id` and lineage fields
- `primary_file` and one optional `preview_file`

**Technical beta requirement:** extend the server contract so OOO becomes real metadata:
- Add a column like `ooo_version` on `states` (if not present).
- Validate allowed values.
- Include `ooo_version` in timeline read responses.
- Update compare UI to show the selected lens for each checkpoint.

This turns OOO from “UI preference only” into a beta-standard artifact.

### 2.3 Rollout and availability model
- Model version names are intentionally provisional at this stage.
- Each name maps to a behavior profile that is defined incrementally.
- Environment configuration should control which model versions are available to users.
- Clients should only allow selection from the enabled set and treat unknown values as non-fatal.

## 3) Lane + lineage: how we model “branches” without real binary merge

### 3.1 Lane (`lane_key`) = practical stream separator
For the architecture competition beta we standardize:
- `model` lane: Rhino/Revit primary model work (.3dm/.rvt)
- `drawings` lane: 2D derived plans/sections/diagrams (.ai/.psd/.pdf)
- `presentation` lane: deck/layout outputs (.indd/.pdf/.pptx as supported)

Backend: commit payload uses `lane_key`.

### 3.2 Lineage (`lineage_type` + `parent_state_id`) = provenance hints
Lineage fields exist to express intent:
- `continues`: continuing from a base checkpoint
- `derived_from`: created from earlier work
- `restores`: a checkpoint created by "restoring" something meaningful
- `forks_from`: creating a parallel direction

Current policy:
- `parent_state_id` supports divergence visibility without requiring full DAG graphs.

Reference:
- [`new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md`](new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md)

## 4) Compare and previews for 2D + 3D (how we make binaries reviewable)

### 4.1 2D: previewable files
For 2D binaries, we rely on user-supplied preview exports:
- Primary: `.ai` / `.psd` / `.indd` (restore source)
- Preview: `preview.png` or `preview.pdf` (compare source)

### 4.2 3D: preview packs (beta contract)
For 3D, MVP recommends a multi-view pack:
- Primary: `.3dm` / `.rvt`
- Preview pack: `front/back/left/right[/perspective]` images

**Important technical limitation (current code):**
- `createCommitState()` currently supports **one** `preview_file` upload per commit.
- That means we cannot directly attach 4 preview images as 4 distinct preview roles without extending the commit payload/UI.

**Beta workaround options (choose one for the beta MVP):**
1. **Single-pack file**: export a single PDF or one combined preview image (collage) containing multiple views.
2. **Schema/UI upgrade**: allow multiple `preview_files[]` and attach multiple `state_files` rows for preview artifacts.

This decision should be finalized when starting the beta.

Reference:
- [`new/esi/docs/esi-mvp-state-versioning-restore-and-compare.md`](new/esi/docs/esi-mvp-state-versioning-restore-and-compare.md)
- [`new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md`](new/esi/new/desktop/docs/FEATURE_CHARACTERISTICS_2D_3D.md)

## 5) Desktop <-> Web sync model (what “in sync” means)

### 5.1 Authentication handoff (desktop)
Desktop uses OAuth handoff + a polling exchange:
- Desktop creates `desktop_auth_requests` and opens web `/login`
- After web sign-in, `/auth/callback` redirects to desktop finalize
- Desktop polls exchange and obtains a Supabase access token

Core implementation:
- `start`: [`new/esi/app/api/desktop/auth/start/route.ts`](new/esi/app/api/desktop/auth/start/route.ts)
- `exchange`: [`new/esi/app/api/desktop/auth/exchange/route.ts`](new/esi/app/api/desktop/auth/exchange/route.ts)
- `finalize`: [`new/esi/app/api/desktop/auth/finalize/route.ts`](new/esi/app/api/desktop/auth/finalize/route.ts)
- OAuth callback: [`new/esi/app/auth/callback/route.ts`](new/esi/app/auth/callback/route.ts)

### 5.2 Project sync (desktop)
Desktop should keep:
- Project list fresh (`GET /api/projects`)
- Timeline/commits visible after pushes (either via web timeline or via later desktop reads)

Implemented base read:
- `GET /api/projects` uses bearer token via `Authorization: Bearer <token>`
  - Desktop calls `apiFetch("/api/projects")` when signed in.

Desktop refresh cadence:
- Desktop uses a refreshProjectList call on startup and after writes.
- Beta requirement: ensure this also triggers after a completed desktop push and after sign-in.

## 6) Divergence/conflict policy for collaboration (Git-like behavior for binaries)

### 6.1 MVP policy (safest beta default)
- Every successful commit becomes a new State row.
- Timeline stays honest: multiple divergent checkpoints can exist.
- No automatic merge of creative binaries.
- The newest successful finish becomes `current=true`.

Reference:
- [`new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md`](new/esi/docs/esi-mvp-multi-device-divergence-and-conflict-policy.md)

### 6.2 Conflict detection levels (how we explain risk)
We adopt the existing planned levels:
- Level 1: harmless parallel history (default)
- Level 2: stale-base warning (warn when parent differs from current)
- Level 3: restore/overwrite danger (hard warning + explicit choice)

Technical note:
- Detecting stale-base is feasible because commits can include `parent_state_id`.

### 6.3 Conflict Envelope Schema v1 (required merge planner artifact)
Each merge-planning attempt should produce a structured conflict envelope with:
- identity:
  - `merge_request_id`
  - `base_state_id`, `left_state_id`, `right_state_id`
- planner outcome:
  - `risk` (`low|medium|high`)
  - `auto_mergeable` (boolean)
  - `recommended_action` (`fast_forward|auto_merge_metadata|human_select_primary|human_create_integration_state`)
- conflict bodies:
  - `artifact_conflicts[]` (path, role, base/left/right hashes, conflict class)
  - `metadata_conflicts[]` (field values + auto-mergeability)
- context:
  - `stale_base_warning`

Required behavior:
- Any `primary` artifact overlap forces human integration.
- Metadata-only conflicts can auto-merge only when deterministic rules exist per field.
- Source states are never removed; integration always appends a new checkpoint.

Implementation detail reference:
- `docs/ooo-2d3d-data-structures-algorithms-plan.md` section `4.3` (Conflict Envelope Schema v1 + decision matrix).

## 7) Git/GitHub-inspired operations (how beta users will do “branch/merge”)

We translate Git operations into Esi actions:
- `git commit` -> upload a state with lane + lineage + previews
- `git branch` -> lane + lineage choices (practical separation)
- `git merge` -> explicit human converge:
  - create an integration checkpoint (new state)
  - mark it `current=true`
  - optionally show provenance in message/metadata

### 7.1 Phase 1 merge representation (single-parent schema)
Current MVP state schema supports one `parent_state_id`.
So Phase 1 can represent a merge as:
- `parent_state_id = chosen base/winner`
- message includes references to additional related states (human auditable)

### 7.2 Phase 2 merge representation (schema upgrade)
To fully represent merge semantics, add:
- `merge_parent_state_id` or `merge_state_ids` (array/json)
- a new `lineage_type` like `merged_from`

This allows the timeline to show a true converge record.

## 8) Required beta engineering checklist (non-exhaustive)
- Persist OOO codename (`ooo_version`) into `states` and return it on timeline read.
- Decide 3D preview pack workaround:
  - single packed preview file OR
  - multi preview upload support (multiple preview_file inputs)
- Ensure desktop/web sync guarantees:
  - project list updates after sign-in and after push
  - timeline reads are consistent with web truth (or implement desktop timeline read)
- Document divergence warning behavior for stale bases and restore warnings.
- Start content-addressing rollout:
  - Phase A: path metadata + `sha256` integrity as canonical blob hash
  - Phase B: `cas_objects` + exact dedupe
  - Phase C/D: `canonical_hash` and `semantic_hash`

## 9) Rules ledger
Canonical rule tracking lives in:
- [`docs/ooo-rules-ledger.md`](docs/ooo-rules-ledger.md)

