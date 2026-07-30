# OOO Content-Addressing Spec (2D/3D)

Build-ready draft for content-addressed storage and identity in OOO.

## 0) Goals

- Use content-based IDs for 2D/3D assets (not path/name as identity).
- Guarantee integrity checks on upload/read.
- Deduplicate exact binary duplicates safely.
- Preserve path context for branch/history UX.
- Keep rollout backward-compatible with existing `states` + `state_files`.

## 1) Hash model (required)

OOO tracks three identity layers per artifact:

1. `blob_hash` (required)
   - Exact hash of uploaded bytes.
   - Canonical algorithm: `sha256` for v1.
   - Used for integrity and exact dedupe.

2. `canonical_hash` (optional, phased)
   - Hash of normalized content stream (format adapter removes noisy metadata when possible).
   - Used for near-equivalent export detection.

3. `semantic_hash` (optional, phased)
   - Domain-aware fingerprint (geometry/sheet signatures).
   - Used for compare intelligence and merge hints.

## 2) Canonical algorithms

- v1 default: `sha256`
- future optional fast path: `blake3` (must still support `sha256` for compatibility)
- hash algorithm must be stored with each object (`hash_algo`)

## 3) Data model contract

### 3.1 Existing table extensions (minimum)

`state_files` (existing):
- `sha256` (already present) -> treat as `blob_hash`
- `source_relative_path` (already added in current migration track)
- add later:
  - `hash_algo text not null default 'sha256'`
  - `canonical_hash text null`
  - `semantic_hash text null`
  - `cas_object_id uuid null` (link to `cas_objects`)

### 3.2 New table: `cas_objects` (v1 dedupe root)

Recommended shape:

- `id uuid primary key`
- `hash_algo text not null` (`sha256|blake3`)
- `blob_hash text not null`
- `byte_size bigint not null`
- `storage_path text not null` (single canonical blob location)
- `mime_type text null`
- `created_at timestamptz not null default now()`

Indexes/constraints:
- unique (`hash_algo`, `blob_hash`, `byte_size`)
- index on (`created_at`)

Notes:
- `state_files` rows are per-state references.
- `cas_objects` row is the deduped binary payload.

### 3.3 Optional join table: `state_file_cas_refs` (if needed)

Only needed if you want strict decoupling:
- `state_file_id uuid not null references state_files(id)`
- `cas_object_id uuid not null references cas_objects(id)`

For now, `cas_object_id` on `state_files` is simpler.

## 4) API contract (server)

### 4.1 Commit write path

`POST /api/projects/:id/states` (existing):
- continue accepting:
  - `primary_file`, `preview_file`
  - `primary_sha256`, `preview_sha256`
  - `primary_relative_path`, `preview_relative_path`
- server behavior:
  1. stream-hash upload bytes (`sha256`)
  2. verify against client-provided hash when present
  3. resolve/insert `cas_objects` by (`hash_algo`,`blob_hash`,`byte_size`)
  4. insert `state_files` with:
     - `sha256` (blob hash)
     - `source_relative_path`
     - `cas_object_id`

### 4.2 Read paths

`GET /api/projects/:id/states` and `GET /api/states/:id`:
- return `state_files[*]` with:
  - `sha256`
  - `source_relative_path`
  - (future) `hash_algo`, `canonical_hash`, `semantic_hash`

### 4.3 Integrity endpoint (optional but recommended)

`POST /api/states/:id/verify-integrity`:
- recompute hash from storage for selected files
- report mismatches (`ok`, `mismatch`, `missing`)

## 5) Deduplication rules

- Exact dedupe key: (`hash_algo`,`blob_hash`,`byte_size`)
- Path/name must not participate in dedupe identity.
- Multiple states can reference the same `cas_object_id`.
- Deleting a state must not delete shared CAS objects unless refcount reaches zero.

## 6) Branch/path attribution rules

For vault map and branch chips:
1. Match by exact `source_relative_path` first.
2. Fallback by `original_filename` only when path missing.
3. Final fallback to active branch context.

Debug provenance tags:
- `path_state`
- `filename_state`
- `active_branch`

## 7) Conflict policy integration

Content addressing does not auto-merge binaries.

Use hashes to classify conflict types:
- same blob hash => no binary conflict
- different blob hash + same relative path => primary artifact conflict (human decision)
- same canonical hash + different blob hash => metadata/export-noise delta

## 8) Security and trust

- Always hash server-side after upload; never trust client hash blindly.
- Enforce max size and mime rules before expensive processing.
- Store audit trail in `provenance_events`:
  - upload hash verification outcome
  - dedupe reuse vs new object creation

## 9) Rollout phases

### Phase A (now)
- Persist path metadata (`source_relative_path`) and branch names.
- Use `sha256` in `state_files` as canonical blob hash.
- Path-first branch attribution in desktop/web reads.

### Phase B
- Introduce `cas_objects` and `cas_object_id`.
- Deduplicate exact blobs on write.
- Add integrity verification endpoint.

### Phase C
- Add `canonical_hash` adapters for PDF/OBJ/FBX first.
- Add deterministic normalization test fixtures.

### Phase D
- Add `semantic_hash` for 2D/3D compare hints.
- Expose semantic delta summaries in Chronicle compare.

## 10) Acceptance tests (must pass)

1. Upload same 500MB asset twice -> one CAS object, two `state_files`.
2. Rename path only -> same `blob_hash`, different `source_relative_path`.
3. One-byte change -> different `blob_hash`.
4. Corrupt storage blob -> integrity verify fails deterministically.
5. Branch attribution resolves by path before filename fallback.
6. Legacy rows without `source_relative_path` still render via fallback.

## 11) Backward compatibility

- All new columns are optional at first.
- Read code must tolerate missing columns/tables with graceful fallback.
- Existing timelines and restores remain valid without CAS links.

## 12) Current implementation status

- Phase A: implemented
  - `source_relative_path` persisted on `state_files`
  - branch/path attribution prefers path first
  - `sha256` treated as canonical blob hash
- Phase B: implemented (initial)
  - `cas_objects` table + `cas_object_id` linkage fields
  - server-side sha256 verification on commit write path
  - exact CAS reuse by (`owner_user_id`, `sha256`, `byte_size`)
  - integrity API: `POST /api/states/:id/verify-integrity`
- Phase C: implemented (initial)
  - canonical hash generation for `pdf`, `obj`, `fbx` in commit pipeline
  - persisted into `state_files.canonical_hash`
