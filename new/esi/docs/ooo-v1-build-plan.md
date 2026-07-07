# OOO v1 Build Plan (Git-like for 2D/3D)

This plan turns OOO into an implementation track for Esi Desktop + Web, while keeping pulse/engine versioning from `docs/ooo-pulse-codenames.md`.

## Purpose and Scope

- Build OOO as Git-like versioning for 2D/3D vaults.
- Preserve immutable checkpoints (states) and retrieve older versions at any time.
- Support visual compare for v2 vs v1 using previews now, richer semantic diff later.

### In Scope (v1)

- Commit creates immutable checkpoint.
- Restore older state after newer commits exist.
- Persist OOO metadata on states (`ooo_version` first).
- Auto-preview fallback in commit flow (image/pdf primary).
- Compare UX for 2D via visual modes.
- Define 3D compare pipeline contract (view-normalized visual compare).
- Permission model for training usage.

### Out of Scope (v1)

- Full geometric/semantic 3D merge in one pass.
- Automatic deep CAD/BIM object-level conflict resolution.
- Multi-parent DAG merge automation in production.

## Key User Truths

- "Can I retrieve v1 after committing v2?" -> Yes. Each commit is immutable.
- "Can I compare v2 vs v1 visually?" -> Yes when previews exist.
- Commit should not block just because user did not manually attach preview.

## Core Objects (Schema)

- `artifact_blob`: content-addressed file object.
- `manifest_tree`: structured vault snapshot and relationships.
- `state`: immutable checkpoint (parent(s), lane, metadata).
- `refs`: mutable pointers (`current`, `review/*`, `release/*`).

## Lineage and Relationships

- `continues`
- `derived_from`
- `restores`
- `forks_from`

Rules:
- Parent-state links are append-only provenance markers.
- No silent overwrite; divergence remains visible.

## API Surface (v1)

- Create/list state.
- Upload/download state artifacts.
- Restore state as current.
- Compare/diff endpoints (preview-first contract).
- Refs read/write endpoints (current/review/release pointers).

## Workflow State Machines

- Desktop commit flow.
- Import/seal flow.
- Restore/current pointer flow.
- Branch/merge-room flow.

## Diff and Compare Model

### 2D Compare (ship first)

Provide 3 modes:

1. Swipe (before/after slider)
2. Difference mask (changed pixels highlighted)
3. Overlay tint:
   - v1: cyan
   - v2: magenta
   - overlap: neutral

### 3D Compare (v1.5 design target)

View-normalized visual compare:

- Fixed cameras: front/back/left/right + iso.
- Same lighting/background for both versions.
- Outputs:
  - side-by-side renders
  - per-view diff heatmaps
  - turnaround animation (v1 + v2 + diff pass)

Suggested colors:
- unchanged: neutral gray
- removed/older geometry: blue
- added/newer geometry: orange/red

## Auto-Preview Policy

Commit button should not force manual preview.

Auto-fill rules (Phase 1):

- If primary is `png/jpg/jpeg/webp` -> use primary as preview.
- If primary is `pdf` -> use primary as preview.
- Else -> no preview attached (commit still allowed).

Status messaging:
- "Auto preview generated"
- or "Could not auto-generate preview; optionally attach one"

## Merge and Conflict Policy

- Hard conflicts (same source artifact collisions)
- Soft conflicts (dependent outputs stale)
- Semantic conflicts (same object/layer/material category touched)
- Merge-room decision creates a new immutable state

## Storage, Integrity, Performance

- SHA-based identity and dedupe.
- Append-only immutable states + mutable refs.
- Chunk/resume upload path.
- Local cache + preview derivatives for faster compare.

## Entitlements and Modules

- `OOO-COMMIT-1`
- `OOO-MAP-1`
- `OOO-PTR-1`
- `OOO-MERGE-1`

Feature gating should be consistent in desktop/web by org entitlements.

## Engine/Pulse Versioning (must match pulse codename doc)

Machine truth:
- `OOO-<PILLAR>-<major>`
- `OOO-ECHO-rN`

Friendly layer:
- pulse names from `resolveOOOPulseCodename(...)`

Rules:
- Keep machine IDs canonical in contracts.
- Treat pulse as display/story layer.
- Do not repurpose "Chronicle" pulse name (Chronicle remains product history language).

## Telemetry and Audit

Capture:
- provenance fields (tool/version/hash chain)
- lifecycle events (commit, restore, compare, merge decisions)
- acceptance/rejection signals for future assistant behaviors

## Training Permissions and Data Governance

Include explicit consent controls in OOO:

- `training_consent` scopes:
  - `analytics_only`
  - `internal_model_training`
  - `product_model_training`
- `training_dataset_items` for training-ready artifact records.
- `provenance_events` for process lineage.

Principles:
- consent-first, revocable
- org default + vault override + per-commit setting
- minimize sensitive data by default
- transparent user messaging (what/why/how long)

## Migration Plan

### Phase 1 (now)

- Persist `ooo_version` on states.
- Implement auto-preview fallback for image/pdf primary.
- Ensure compare opens whenever previews exist.

### Phase 2

- Refs API and review/release pointers.
- 2D visual compare modes in product UX.

### Phase 3

- 3D view-normalized compare pipeline and turnaround assets.
- Training consent + dataset + provenance tables and workflows.

## Completion and Cancel Metrics

Use these to decide if a phase is complete or should be canceled/rolled back.

### Done Metrics (Phase 1)

- >=95% of image/pdf commits produce a preview without manual attach.
- 0 regression in successful commit creation rate.
- Older states can still be restored after newer commits.
- Timeline responses include persisted `ooo_version`.

### Cancel / Rollback Triggers

- Commit success rate drops by >2% after rollout.
- Auto-preview step increases median commit latency by >20%.
- Preview mismatch/corruption incidents exceed agreed threshold (e.g., >1%).
- Restore correctness is impacted for any existing state.

If rollback trigger occurs:
- disable auto-preview fallback behind flag,
- keep commit path operational,
- log incidents and fix before re-enable.
