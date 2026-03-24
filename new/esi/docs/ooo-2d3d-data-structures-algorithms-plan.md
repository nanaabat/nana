# OOO 2D/3D Data Structures and Algorithms

Working implementation document for OOO versioning in Esi desktop + web.

This document translates Git-style version control into 2D/3D creative workflows where most source artifacts are binary files and geometric states, not plain text.

---

## 1) Problem Framing

### Why direct Git text heuristics do not transfer
- Git is optimized for line-oriented text merge.
- Creative project files (`.3dm`, `.rvt`, `.psd`, `.ai`, `.indd`) are mostly binary and often tool-internal.
- Two independent edits can be valid but not machine-mergeable without breaking files.

### OOO translation objective
OOO must provide Git-grade guarantees in a binary-first domain:
- immutable history
- branch-like divergence support
- auditable restore
- comparable checkpoints
- collaborative conflict handling

The MVP does this with snapshots + metadata + previews + explicit human converge.

---

## 1.1) Immutability Invariants (2D/3D translation)

This section captures the core rule set in plain language and technical language so product, design, and engineering use the same foundation.

### A) The "Not Changed in Place" rule

In a normal mutable 3D design flow, pressing Save overwrites the prior file bytes on disk. The old state is effectively destroyed unless the user manually made a copy.

In OOO (immutable flow):
- **Checkpoint**: a snapshot event of the project state (including 2D/3D artifacts and metadata).
- **Artifacts**: primary 2D/3D binaries ("opaque blobs") plus sidecars (metadata and previews).
- **Rule**: once Checkpoint A is recorded, its payload is locked. A later edit creates Checkpoint B with a new identity.

Important technical precision:
- "Completely separate set of data" is logical identity, not always full physical duplication.
- Unchanged blobs can be referenced by hash from earlier checkpoints.

### B) Referencing vs diverging

Because old checkpoints are immutable, history grows as a graph:

- **Referencing (straight path)**: Checkpoint B reuses unchanged parts of A and records only changed blobs/metadata plus a parent link to A.
- **Diverging (branch path)**: new Checkpoint C can also start from A. A remains intact and reusable as a valid starting point.

This is the minimum branch-capable behavior needed for collaborative 2D/3D work.

### C) Why this is the safety net for 2D/3D collaboration

| Concern | Mutable ("standard save") | Immutable (OOO) |
|---|---|---|
| Mistakes | Last good state can be overwritten | Jump back to an earlier checkpoint |
| Audit trail | Evolution can be lost | Every checkpoint is permanent history |
| Trust | Requires manual "Save As" habits | Hash + immutable state identity verify integrity |
| Collaboration | Concurrent edits can overwrite or corrupt | Concurrent edits become separate checkpoints |

### D) The technical composition of an immutable checkpoint

Every checkpoint must include:
- **Blobs**: raw 2D/3D artifact bytes, content-addressed by stable hash.
- **Metadata ("packing slip")**: lane, author, timestamp, message, OOO model version, preview links, optional lineage context.
- **Parent link**: pointer to the checkpoint this one grows from (`parent_state_id`; multi-parent later for richer merge semantics).

### E) Hard invariants (must always hold)

1. Checkpoint payload immutability: blob hash and manifest hash never change after commit.
2. Append-only history: new work appends new checkpoints; prior checkpoints are never edited in place.
3. Causal linkage: every non-root checkpoint references at least one prior checkpoint.
4. Deterministic restore: selecting a checkpoint always resolves to the exact primary artifact bytes recorded at commit time.
5. Divergence safety: parallel updates produce parallel checkpoints; no silent overwrite.

---

## 2) Git Primitive -> OOO 2D/3D Primitive Map

| Git primitive | OOO equivalent | MVP behavior |
|---|---|---|
| Repository | Project | Stable container of states and references |
| Commit | StateCommit | Immutable checkpoint row and attached artifacts |
| Tree | AssetManifest / TreeNode | Deterministic list/tree of attached artifacts |
| Blob | BlobObject | Content-addressed binary file object |
| Branch ref | RefPointer + lane/lineage path | Named pointer to a current state per workflow context |
| HEAD | `current=true` state (global) and optional lane head | Active state pointer(s) |
| Merge commit | Integration StateCommit | Human-reviewed converge record |
| Index (staging) | CommitIntent | Explicit selected file set + metadata before commit |

---

## 3) Canonical Data Structures (MVP)

The structures below are implementation contracts. Field names can map to SQL columns, JSON payloads, or typed interfaces.

### 3.1 Project

```ts
type Project = {
  id: string;                     // UUID
  name: string;
  created_at: string;             // ISO timestamp
  created_by: string;             // user id
  current_state_id: string | null;
  enabled_ooo_versions: string[]; // e.g. ["echo","trace","snapshot"]
};
```

### 3.2 StateCommit

```ts
type LaneKey = "model" | "drawings" | "presentation" | "other";
type LineageType = "continues" | "derived_from" | "restores" | "forks_from";

type StateCommit = {
  id: string;
  project_id: string;
  parent_state_id: string | null;         // MVP single parent
  lane_key: LaneKey;
  lineage_type: LineageType;
  ooo_version: string | null;             // model version name
  commit_message: string;
  author_user_id: string;
  manifest_hash: string;                  // root hash of TreeNode / AssetManifest
  primary_blob_hash: string;              // required restore source
  preview_pack_hash: string | null;       // optional compare source
  current: boolean;
  created_at: string;
  client_context: {
    desktop_version?: string;
    app_surface?: "desktop" | "web";
    base_state_seen?: string | null;
  } | null;
};
```

### 3.3 BlobObject (content-addressed file unit)

```ts
type BlobRole = "primary" | "preview" | "aux";

type BlobObject = {
  hash: string;                   // sha256(content bytes)
  size_bytes: number;
  mime_type: string;
  storage_path: string;
  original_filename: string;
  role: BlobRole;
  created_at: string;
};
```

### 3.4 AssetManifest and TreeNode

```ts
type TreeNode = {
  path: string;                   // logical path within commit payload
  blob_hash: string;
  role: BlobRole;
  lane_key: LaneKey;
  tags: string[];                 // optional semantic tags
};

type AssetManifest = {
  manifest_hash: string;          // sha256(canonical_json(TreeNode[] + metadata))
  entries: TreeNode[];
  counts: {
    primary: number;
    preview: number;
    aux: number;
  };
};
```

### 3.5 PreviewPack (2D and 3D compare unit)

```ts
type PreviewKind = "single_image" | "single_pdf" | "multi_view_pack";

type PreviewPack = {
  hash: string;
  kind: PreviewKind;
  view_labels: string[];          // e.g. ["front","left","right","perspective"]
  root_blob_hash: string;         // pack file or primary preview asset
  generated_by_user: boolean;
};
```

MVP constraint:
- support one preview artifact upload in commit flow
- represent multi-view as one packed file (PDF/collage)

### 3.6 RefPointer

```ts
type RefKind = "project_current" | "lane_current" | "named_ref";

type RefPointer = {
  id: string;
  project_id: string;
  kind: RefKind;
  lane_key: LaneKey | null;
  name: string;                   // e.g. "main", "model-head", "jury-freeze-wk2"
  state_id: string;
  updated_at: string;
  updated_by: string;
};
```

### 3.7 SpatialMetadataSidecar (geometry-aware index support)

```ts
type SpatialMetadataSidecar = {
  blob_hash: string;
  units: string | null;           // m, mm, ft, in
  bbox_min: [number, number, number] | null;
  bbox_max: [number, number, number] | null;
  vertex_count: number | null;
  object_count: number | null;
  layer_names: string[] | null;
  topology_signature: string | null;
  transform_signature: string | null;
  extracted_at: string;
};
```

### 3.8 Secondary index structures
- `state_by_project_created_at(project_id, created_at desc)`
- `state_by_project_lane_created_at(project_id, lane_key, created_at desc)`
- `state_by_project_author_created_at(project_id, author_user_id, created_at desc)`
- `blob_by_hash(hash)`
- `spatial_by_blob_hash(blob_hash)`

---

## 4) MVP Algorithms (Shipping Path)

### 4.0 Snapshot model algorithm (Git power translation)
Git is snapshot-first logically: each commit points to a project state map, not a replay script of edits.
For OOO this means each `StateCommit` must be directly loadable as "what the project looks like now."

OOO snapshot rule:
1. Build canonical manifest of artifacts for the checkpoint.
2. Hash each artifact and the manifest.
3. Store immutable `StateCommit` with parent pointer and metadata.
4. Update active pointer (`project_current`, optional lane pointer) without mutating old state payloads.

Why this is correct for 2D/3D:
- Instant point lookup: open checkpoint N by loading its manifest and referenced blobs.
- No replay dependency on checkpoint N-1.
- Works for opaque binary artifacts and geometry outputs.

Complexity target:
- checkpoint load by id: O(1) for state header + O(k) for k manifest entries.

### 4.05 Content-addressable storage algorithm (Git power translation)
Content-addressable storage is the integrity and dedupe backbone for OOO.
Identity is derived from content bytes, not mutable file names.

#### What is a hash in OOO
- OOO uses SHA-256 for artifact identity.
- Input: raw artifact bytes (2D/3D binaries, previews, sidecars).
- Output: 64-character hex digest used as the blob identity key.

#### Integrity rule (tamper-evident seal)
- Hash is calculated from content, so hash acts as identity.
- If one byte changes (including tiny coordinate serialization changes), hash changes.
- Corruption detection happens whenever verification is performed (ingest, restore/download, audits).

#### Name-based vs content-based addressing
| Feature | Name-based folders | Content-addressed OOO |
|---|---|---|
| Lookup key | path/filename | hash(content bytes) |
| Duplicate handling | stores each copy | reuses identical bytes by hash |
| Rename impact | can break assumptions | no identity change if bytes unchanged |
| Verification | manual/open/check | deterministic hash verification |

#### Dedup caveat for 2D/3D binaries
- Dedupe is guaranteed only for identical bytes.
- Two visually similar exports may still have different bytes due to tool metadata/order/timestamps.
- Later optimization can add canonicalization/chunking to improve reuse rates.

Ingest pipeline:
1. Receive artifact stream.
2. Compute `sha256(content_bytes)` while streaming.
3. Check object index for existing hash:
   - exists: reuse pointer, skip duplicate physical write.
   - missing: persist object and register hash -> storage path mapping.
4. Attach hash references to manifest entries.
5. Seal `StateCommit` with `manifest_hash`.

Verify pipeline (restore/download):
1. Resolve blob by hash from manifest entry.
2. Fetch bytes.
3. Optional strict mode: recompute hash and compare with referenced hash.
4. Return artifact bytes to client.

Why this matters for 2D/3D:
- Identical exports can reuse object storage.
- Corruption detection is deterministic (hash mismatch).
- Checkpoint trust does not depend on path names or user memory.

Complexity target:
- hash lookup dedupe check: O(1) expected with hash index.
- ingest cost: O(n) on artifact bytes (single-pass stream hash).

### 4.08 Cheap refs / branch pointers algorithm (Git power translation)
Branching in OOO should be pointer-cheap:
- creating a branch/ref means creating a small `RefPointer` to an existing `StateCommit`
- no project-wide blob duplication is required for branch creation

#### Ref operations
1. **Create ref**:
   - insert new `RefPointer(name -> state_id)`
2. **Move ref**:
   - update existing `RefPointer` target to a newer state
3. **Checkout ref**:
   - resolve `ref -> state_id -> manifest -> blobs`
   - load target checkpoint state into workspace view

Important precision:
- checkout is not "do nothing"; it switches active pointer and loads the target state map
- state payloads remain immutable regardless of ref movement

#### Why this helps 2D/3D experimentation
- Team can create `Option_A`, `Option_B`, `Roof_Test_01` instantly.
- Failed experiments can be abandoned by removing pointer references.
- Main path remains intact with auditable lineage.

#### Save As vs pointer branching
| Feature | "Save As" copy workflow | OOO pointer branching |
|---|---|---|
| Creation speed | slow for large binaries | near-instant pointer create |
| Storage behavior | often duplicates full files | reuses unchanged hashed artifacts |
| Experiment isolation | naming discipline dependent | explicit isolated refs |
| Merge behavior | manual convention | fast-forward where possible; binary integration is human-reviewed |
| Risk profile | high file confusion risk | lower with auditable refs + lineage |

Complexity target:
- create/move ref: O(1) expected (indexed pointer row)
- checkout ref resolve: O(1) state header + O(k) manifest entries

### 4.1 Commit algorithm (snapshot + manifest)

#### Staging / CommitIntent architecture (Git index translation)
OOO uses a three-stage flow to prevent accidental or noisy checkpoints:
1. **Working directory (messy state)**:
   - all in-progress changes, including accidental edits.
2. **Staging area (CommitIntent)**:
   - explicit selection of artifacts and metadata intended for commit.
3. **StateCommit (immutable record)**:
   - snapshot sealed from validated staged content only.

Important precision:
- staging is a commit-intent layer between working edits and immutable commit storage,
  not a RAM-level primitive.

#### CommitIntent as "Letter of Intent"
Commit messages and staged selection should explain **why** the checkpoint exists.
Example of strong intent:
- "Optimized `(x,y,z)` layout for drying racks to improve airflow."

This gives collaborators meaningful evolution history rather than opaque file churn.

#### Why staging is better for large 2D/3D projects
| Feature | Auto-save / standard save | Staging + CommitIntent |
|---|---|---|
| Control | can capture accidental edits | captures only explicitly staged changes |
| Clarity | unclear checkpoint scope | clear checkpoint scope and reason |
| Reverting before commit | undo many tiny edits manually | unstage selected changes before commit |
| Collaboration readability | noisy timeline | clean, explainable progression |

#### Required CommitIntent fields
- staged artifacts (`primary`, `preview`, `aux`)
- lane + OOO model version name
- parent/base state
- validation status and errors
- idempotency key
- intent message

Only validated `CommitIntent` objects should be sealed into immutable `StateCommit` rows.

1. Collect `CommitIntent`:
   - selected lane
   - selected OOO model version name
   - parent/base state (if chosen)
   - primary file + optional preview file
2. Normalize filenames and metadata (deterministic ordering, UTF-8 normalization).
3. Compute content hash for each uploaded file (`sha256`).
4. Upsert `BlobObject` by hash (dedupe storage if hash exists).
5. Build `TreeNode[]`, sorted by canonical key (`role:path:blob_hash`).
6. Compute `manifest_hash = sha256(canonical_json(treeNodes + counts))`.
7. Insert `StateCommit` (append-only).
8. Update `RefPointer` (`project_current`; optional `lane_current`) to new state.

Complexity target:
- file hashing: O(total_bytes)
- manifest build/sort: O(n log n), n = number of attached artifacts
- state insert/index updates: O(log N) with indexed tables

### 4.2 Change detection algorithm (compare)
Given state A and state B:
1. Load manifests and metadata.
2. Fast path:
   - if `manifest_hash` equal -> no content change
3. Artifact-level diff:
   - compare sets of `blob_hash` by role/path
   - classify add/remove/replace
4. For binary primary changes:
   - report metadata delta (`size`, `mime`, `bbox`, `vertex_count`, `topology_signature`)
5. For preview assets:
   - render side-by-side compare URL bundle

Complexity target:
- manifest set diff: O(n + m)
- metadata diff: O(k), k = compared fields

### 4.3 Branch and merge policy algorithm

#### Fast-forward condition
Allow pointer fast-forward when proposed state ancestry includes current pointer.
- check with parent traversal from candidate to root
- complexity O(h), h = ancestry depth

#### 3-way merge scope in MVP
Machine merge only for commit metadata and manifest references:
- mergeable:
  - tags
  - textual commit annotations
  - non-conflicting pointer metadata
- non-mergeable by default:
  - primary binary payload content

#### Conflict envelope for binaries
When divergent binary updates exist:
1. keep both states immutable
2. mark conflict context (`base`, `left`, `right`)
3. require human integrate decision
4. create Integration StateCommit pointing to chosen primary and optional merged preview pack

#### Conflict Envelope Schema v1 (implementable contract)
```ts
type ConflictClass =
  | "metadata_only"
  | "preview_only"
  | "primary_binary"
  | "mixed";

type MergeRisk = "low" | "medium" | "high";

type ArtifactConflict = {
  path: string;
  role: "primary" | "preview" | "aux";
  base_hash: string | null;
  left_hash: string | null;
  right_hash: string | null;
  class: ConflictClass;
};

type MetadataConflict = {
  field: string;
  base_value: unknown;
  left_value: unknown;
  right_value: unknown;
  auto_mergeable: boolean;
};

type ConflictEnvelopeV1 = {
  project_id: string;
  merge_request_id: string;
  base_state_id: string;
  left_state_id: string;
  right_state_id: string;
  generated_at: string;
  generated_by: string; // user id or "system"
  risk: MergeRisk;
  artifact_conflicts: ArtifactConflict[];
  metadata_conflicts: MetadataConflict[];
  stale_base_warning: boolean;
  auto_mergeable: boolean;
  recommended_action:
    | "fast_forward"
    | "auto_merge_metadata"
    | "human_select_primary"
    | "human_create_integration_state";
};
```

#### Conflict decision matrix (MVP)
| Condition | Action | Notes |
|---|---|---|
| No overlap + ancestry contains current | `fast_forward` | Move pointer only |
| Metadata conflicts only and all `auto_mergeable=true` | `auto_merge_metadata` | Create integration state optional |
| Preview-only overlap, no primary conflict | `human_select_primary` | Reviewer picks preferred preview output |
| Any primary binary overlap | `human_create_integration_state` | Required; no blind auto-merge |
| Base is stale (`parent_state_id` behind current) | keep commit + warning | Preserve history; mark stale-base in envelope |

#### Integration checkpoint record (required fields)
When human integration is chosen, write:
- `integration_of_base_state_id`
- `integration_of_left_state_id`
- `integration_of_right_state_id`
- `integration_decision_summary`
- `integration_decided_by_user_id`
- `integration_decided_at`

#### Application: "Big Build" integrity
In a multi-user architecture workflow, OOO should preserve integrity while combining parallel work:
- User 1 updates 2D irrigation paths (`drawings` lane)
- User 2 updates 3D modular housing (`model` lane)
- User 3 adjusts site topography (`model` or terrain lane)

How OOO handles this:
1. Use ancestry (`base`, `left`, `right`) to classify overlaps.
2. Auto-integrate only non-conflicting metadata changes.
3. For primary binary conflicts, require human integration decision.
4. Append integration checkpoint; keep source checkpoints immutable.

This gives deterministic collaboration safety:
- no silent overwrite
- explicit provenance for integrate decisions
- auditable "Big Build" convergence over time

### 4.4 Sync algorithm (desktop <-> web)
Pull-then-push protocol:
1. Pull refs + recent state headers from server.
2. Validate local base pointer freshness.
3. Push missing blobs by hash (idempotent object upload).
4. Push manifest and commit metadata.
5. Server atomically inserts state and updates pointers.
6. Client re-pulls project heads for confirmation.

Resilience requirements:
- idempotency key per commit intent
- resumable upload by chunk/hash checkpoint
- exponential backoff on transient failures
- never create duplicate state rows for retry of same intent id

Complexity target:
- pointer sync: O(r), r = number of refs fetched
- missing-object check: O(n) expected with hash set lookup

---

## 5) Algorithmic Performance Budgets (Beta Targets)

- Commit creation under normal conditions (single primary + single preview, <= 1.0 GB total):
  - local prepare/hash: <= 10 s on typical team workstation
  - upload + state finalize: <= 30 s on standard broadband
- Project list and timeline freshness desktop/web:
  - eventual consistency target: 15-30 s
- Compare action response:
  - metadata+preview load start <= 2 s (excluding very large preview downloads)
- Hash dedupe effectiveness:
  - avoid duplicate blob storage for identical exports across retries

---

## 6) R&D Track (Post-MVP Math and Physics Translation)

This section is intentionally separated from the shipping path.

### 6.1 Geometric diff primitives
- Point correspondence:
  - nearest-neighbor or feature-based matching between sampled point sets
  - output displacement vectors and confidence
- Topology signature:
  - canonicalized mesh adjacency fingerprint for coarse identity checks
- Transform decomposition:
  - decompose object transforms into translation/rotation/scale deltas

### 6.2 Physics translation model for merge reasoning
- Rigid change class:
  - preserves local shape; merge candidate by transform composition
- Non-rigid change class:
  - alters topology/shape; requires conflict-biased handling
- Constraint-preserving integration:
  - encode constraints (axis locks, floor levels, envelope limits)
  - reject merges that violate hard constraints

### 6.3 Probabilistic object identity across exports
- problem: re-export can scramble object ids
- approach:
  - compute multi-feature signatures (bbox ratio, centroid, local topology hash, material tag)
  - perform weighted bipartite matching between versions
  - assign identity confidence score for downstream compare/merge UI

---

## 7) Beta Instrumentation and Validation

### 7.1 Metrics
- sync_latency_p50 / p95
- commit_finalize_latency_p50 / p95
- compare_open_latency_p50 / p95
- divergence_rate (states with non-head parent)
- integration_rate (human converge checkpoints / divergences)
- restore_success_rate
- preview_missing_rate

### 7.2 Architecture competition scenarios
1. Rhino model iteration in `model` lane with daily commits.
2. 3D -> 2D handoff (`model` to `drawings`) with preview-based comparison.
3. Two-contributor divergence on same base state; verify both histories preserved.
4. Reviewer integration decision; mark new current and preserve provenance.
5. Presentation build lane with InDesign/PDF outputs and restore drills.

### 7.3 Test pass criteria
- No silent overwrite in divergence drills.
- Restore always returns exact primary artifact for selected state.
- Compare enables human reviewers to explain change intent consistently.
- Desktop and web converge to same visible current state within target window.

---

## 8) Rollout Checkpoints

### Phase 1: Immutable commit graph + binary-safe compare
- Implement canonical structures and commit/sync/compare pipeline.
- Persist `ooo_version` with state rows.
- Use single preview artifact contract.

### Phase 2: Lane-aware assisted merge
- Add conflict envelope and integration checkpoint UX.
- Add explicit merge metadata fields (second parent or merge parent set).

### Phase 3: Geometry-aware merge experiments
- Introduce object identity matching and geometry diff confidence.
- Gate advanced merge suggestions behind feature flags and telemetry.

---

## 9) Architecture Flow

```mermaid
flowchart TD
  userOps[UserOperations] --> commitIntent[CommitIntentBuilder]
  commitIntent --> hashPipeline[HashAndNormalizePipeline]
  hashPipeline --> blobStore[ContentAddressedBlobStore]
  hashPipeline --> manifestBuild[ManifestBuilder]
  manifestBuild --> stateInsert[StateCommitAppendOnlyInsert]
  stateInsert --> refUpdate[RefPointerUpdate]
  stateInsert --> compareIndex[MetadataAndSpatialIndex]
  refUpdate --> syncEngine[DesktopWebSyncEngine]
  compareIndex --> compareEngine[CompareEngine]
  compareEngine --> mergePlanner[HumanConvergePlanner]
  syncEngine --> desktopClient[DesktopClient]
  syncEngine --> webClient[WebClient]
```

---

## 10) Acceptance Criteria
- Git-to-OOO mapping is explicit and actionable for engineering.
- Data structures include field-level contracts for state, manifest, blob, refs, and geometry sidecar.
- MVP algorithms are implementable without deep-learning dependency.
- R&D math/physics methods are isolated from immediate shipping requirements.
- Validation framework reflects real architecture-team workflows and tools.

---

## 11) Readiness Checklist v1 (Pass/Fail)

Use this before expanding beta cohorts.

| Area | Pass criteria | Status |
|---|---|---|
| Access control | Project roles defined (`owner/editor/reviewer/viewer`), and only allowed roles can move `current` or integrate merges | ☐ |
| Locking policy | Soft-lock flow defined for fragile binaries; lock status visible in UI; lock override is audited | ☐ |
| Upload resilience | Chunked/resumable upload works for >=1GB artifact, with retry + idempotency | ☐ |
| CAS integrity | `sha256` verified on ingest and restore; hash mismatch raises explicit error path | ☐ |
| Dedup behavior | Re-upload of identical bytes reuses blob hash/object mapping | ☐ |
| Sync guarantees | Desktop/web project list and current pointer converge within 15-30s under normal network | ☐ |
| Conflict envelope | `ConflictEnvelopeV1` emitted for merge planning; primary binary conflicts force human integration | ☐ |
| Integration audit | Integration checkpoint stores base/left/right + decision summary + actor + timestamp | ☐ |
| Compare quality | Side-by-side preview + metadata compare works for 2D and 3D preview packs | ☐ |
| Restore safety | Restore never silently overwrites local work; user options include copy/backup/cancel | ☐ |
| Observability | Metrics emitted: sync latency, finalize latency, conflict rate, restore success, preview missing rate | ☐ |
| Recovery plan | Object store + metadata backup/restore documented and test-run at least once | ☐ |

### Go/No-Go gate
- **Go**: all critical rows pass (`Access control`, `CAS integrity`, `Sync guarantees`, `Conflict envelope`, `Restore safety`).
- **No-Go**: any critical row fails.

---

## 12) Active Issue-Solving Plan (Now)

Use this section to actively close readiness gaps.

| Priority | Issue | Immediate action | Deliverable |
|---|---|---|---|
| P0 | Inconsistent desktop/web sync visibility | Add forced refresh after sign-in + commit finalize; add sync heartbeat indicator | Verified sync test run with timestamps |
| P0 | Merge ambiguity for binaries | Enforce `ConflictEnvelopeV1` + block auto-merge on `primary` conflicts | Merge planner test fixtures + API validation |
| P0 | Restore risk to local work | Add restore preflight hash check + copy/backup/cancel UX | Restore safety QA script and screenshots |
| P1 | Preview inconsistency across tools | Define fixed preview profile (size/aspect/naming) per lane template | Preview contract doc + validator checks |
| P1 | Missing role boundaries | Implement role checks for ref move/integration actions | Authorization matrix + route guards |
| P2 | Large artifact reliability | Add resumable/chunked upload with idempotency | Upload resilience report (1GB test) |
| P2 | Weak observability loops | Wire metrics and alert thresholds for sync/conflict/restore failures | Dashboard + alert playbook |

### Execution rhythm (recommended)
1. Pick one P0 issue at a time.
2. Define test case first.
3. Implement smallest fix.
4. Re-run checklist row and mark pass/fail.
5. Log decision in `docs/ooo-rules-ledger.md` if rule behavior changes.

---

## 13) Solution Blueprint (Execute Now)

This section translates the open issues into implementable decisions.  
For each area: **Decision -> Build now -> Done when**.

### 13.1 Access control model (roles + privileged actions)
**Decision**
- Role set per project: `owner`, `editor`, `reviewer`, `viewer`.
- Action policy:
  - move `current`: `owner`, `reviewer`
  - create integration checkpoint: `owner`, `reviewer`
  - restore/download: `owner`, `editor`, `reviewer` (viewer download optional by project setting)
  - commit/create state: `owner`, `editor`

**Build now**
- Add `project_members(project_id, user_id, role, added_at, added_by)` table.
- Add role checks on routes that mutate refs/current/integration.
- Add UI role badges and disabled actions with explicit reason text.

**Done when**
- Unauthorized role attempts return 403 and are logged.
- Role matrix tests pass for all sensitive endpoints.

### 13.2 Locking strategy for fragile assets
**Decision**
- Default: soft lock (advisory) with TTL.
- Optional hard lock on protected file paths (project policy toggle).

**Build now**
- Add `asset_locks(project_id, logical_path, lock_type, holder_user_id, expires_at, created_at)`.
- Commit planner checks lock table:
  - soft lock -> warning + override allowed
  - hard lock -> block unless holder/owner override

**Done when**
- Lock status visible before commit.
- Conflict envelope includes lock context.

### 13.3 Large file transport (resumable/chunked)
**Decision**
- Chunked upload protocol with commit-level idempotency key.

**Build now**
- Endpoints:
  - `POST /api/upload/init`
  - `PUT /api/upload/chunk`
  - `POST /api/upload/complete`
- Server stores chunk manifest with rolling hash and supports resume by missing chunk list.

**Done when**
- 1GB interrupted upload resumes from last confirmed chunk.
- Duplicate retries do not create duplicate blobs.

### 13.4 Storage lifecycle (retention + GC without provenance loss)
**Decision**
- Keep all referenced blobs indefinitely in active beta.
- Archive unreferenced blobs after grace period; delete only after integrity + policy checks.

**Build now**
- Blob reference counter/materialized view by `blob_hash`.
- GC job:
  1. find unreferenced blobs
  2. move to archive tier
  3. delete after retention window + checksum audit

**Done when**
- No referenced blob is ever deleted.
- GC audit report produced each run.

### 13.4.1 Reachability-Based Forever Storage Policy (Git-aligned)
This policy mirrors Git/GitHub philosophy while fitting OOO 2D/3D workloads.

**Core promise**
- Committed, reachable history is retained indefinitely.

**Reachability definition**
- A blob is **reachable** if referenced by any committed `StateCommit` manifest.
- A state is **reachable** if linked from project refs/history that the product treats as version history.

**Retention classes**
- **Forever-retained**:
  - committed `StateCommit` rows
  - manifests referenced by committed states
  - blobs referenced by those manifests
- **GC-eligible**:
  - abandoned upload sessions
  - uncommitted temp chunks
  - failed intents not referenced by any committed state
  - orphaned blobs with zero references after grace window

**Backend optimization (transparent to users)**
- Repack/compress/dedupe objects internally.
- Move cold but reachable objects to archive tiers.
- Do not change logical recoverability of committed versions.

**Safety constraints**
- Never delete any reachable blob.
- Verify integrity by hash during restore and periodic scrubs.
- Keep GC logs and reason codes for every deleted orphan.

**Suggested product wording**
- "Committed versions are retained indefinitely."
- "Older versions may restore more slowly due to archival optimization."
- "Temporary uncommitted uploads may be cleaned automatically."

**Suggested legal wording**
- "OOO retains committed, reachable version history indefinitely, subject to account and legal obligations."
- "Uncommitted temporary upload artifacts may be removed as operational data."

### 13.5 Schema evolution safety
**Decision**
- Version all manifests and sidecars (`schema_version` required).

**Build now**
- Add `schema_version` fields on `AssetManifest` and sidecars.
- Add migration adapters: `v1 -> v2` readers (read old, normalize to current model in memory).

**Done when**
- Old checkpoints load after schema changes without manual fixes.

### 13.6 Cross-tool normalization (Rhino/Adobe/render)
**Decision**
- Tool-specific extractors feed a canonical metadata schema.

**Build now**
- Canonical sidecar:
  - `units`, `bbox`, `object_count`, `layer_names`, `render_profile`, `source_tool`, `source_version`.
- Build extractor adapters per tool family and fallback parser for unknowns.

**Done when**
- Same model exported from two tool versions yields stable normalized fields where expected.

### 13.7 Deterministic preview policy
**Decision**
- Required preview profile per lane template:
  - fixed dimensions, format, color space, naming.

**Build now**
- Add preview validator in commit pipeline.
- Reject nonconforming preview or auto-normalize (if deterministic transform available).

**Done when**
- Compare view no longer shifts layout/scale unpredictably across users.

### 13.8 Conflict UX quality
**Decision**
- Single-screen conflict view must answer:
  - what changed
  - where (path/lane)
  - by whom
  - recommended next step

**Build now**
- Conflict UI binds directly to `ConflictEnvelopeV1`.
- Add quick actions: `keep-left`, `keep-right`, `create-integration`.

**Done when**
- Reviewer can resolve a conflict without opening external tools for basic context.

### 13.9 Integration auditability
**Decision**
- Integration without rationale is invalid.

**Build now**
- Require fields:
  - `integration_decision_summary`
  - `integration_decided_by_user_id`
  - `integration_decided_at`
  - `integration_of_{base,left,right}_state_id`
- Enforce non-empty summary in API validator.

**Done when**
- Every integration checkpoint is fully auditable.

### 13.10 Observability/metrics
**Decision**
- Emit event metrics from commit/sync/restore/conflict flows.

**Build now**
- Event set:
  - `sync_latency_ms`
  - `restore_failed`
  - `preview_missing`
  - `conflict_detected`
  - `merge_resolution_time_ms`
- Dashboard with p50/p95 and alert thresholds.

**Done when**
- Team can detect regressions within one release cycle.

### 13.11 Offline behavior
**Decision**
- Offline commit queue with rebase-on-reconnect planner.

**Build now**
- Queue entries include:
  - `intent_id`, `base_state_seen`, `idempotency_key`, staged hashes.
- On reconnect:
  1. fetch latest refs
  2. classify stale-base
  3. push if safe, else generate conflict envelope

**Done when**
- Offline commits do not disappear or duplicate after reconnect.

### 13.12 Disaster recovery
**Decision**
- Dual backup strategy: metadata DB + object store snapshots.

**Build now**
- Daily backup runbooks:
  - DB point-in-time restore test
  - object store snapshot restore test
- Weekly integrity scrub:
  - sample blobs, recompute hash, verify manifest references

**Done when**
- Recovery drill succeeds within target RTO/RPO.

### 13.13 Performance budgets by artifact class
**Decision**
- Define class-specific SLOs (not one global number).

**Build now**
- Artifact classes:
  - `2d_doc` (`.ai/.psd/.indd/.pdf`)
  - `3d_model` (`.3dm/.rvt`)
  - `render_pack` (images/video bundles)
- Track per-class commit + compare latencies.

**Done when**
- SLO report produced per class for each beta release.

### 13.14 Compliance / IP controls
**Decision**
- Security baseline mandatory for all beta artifacts.

**Build now**
- Encryption:
  - at rest (object store + DB)
  - in transit (TLS)
- Access:
  - signed URLs with short TTL
  - optional legal hold flag on projects/artifacts
- Export controls:
  - download policy by role/project setting

**Done when**
- Security checklist passes before broader beta onboarding.

### 13.15 Migration from "Save As" workflows
**Decision**
- Provide guided import into lane+state model.

**Build now**
- Import wizard:
  1. scan folder chronology
  2. infer candidate lanes by path/name rules
  3. create staged checkpoints in review mode
  4. user confirms mapping before final import

**Done when**
- Team can migrate legacy folder projects without losing chronology context.

### 13.16 2-week execution order (practical)
1. Week 1 P0:
   - access control
   - conflict envelope enforcement
   - restore safety
   - sync visibility + metrics baseline
2. Week 2 P1/P2:
   - preview determinism
   - chunked uploads
   - offline queue + reconnect rebase
   - migration wizard alpha

### 13.16.1 2-day killer-feature sprint (Merge Room v1)
For immediate beta value and paid conversion testing, build:
- [`docs/ooo-merge-room-v1.md`](docs/ooo-merge-room-v1.md)

This is the fast track subset that delivers one daily trusted "Current Build" ritual for the whole team.

### 13.17 Rule updates required
When implemented, add or update rule IDs in:
- `docs/ooo-rules-ledger.md`
for:
- access control matrix
- lock behavior
- upload resumability
- restore safety contract
- conflict resolution contract
