# Implementation Plan

How to build OOO from documentation to running infrastructure. This plan is **language-agnostic** at the architecture level; recommended stack choices are noted where they reduce risk.

**Target:** Phase 0 substrate — record store, geometry pool, identity registry, submit/pull API, CLI verification.

**Implementation language:** **Rust** ([ADR-010](decisions/010-rust-implementation-language.md)). Connectors: C# (Rhino). Esi: TypeScript.

---

## Repository Layout

```
ooo/
├── docs/                  # Design documentation
├── schemas/               # JSON Schema
├── proto/                 # Protobuf + gRPC service
├── examples/              # Sample payloads
├── Cargo.toml             # Rust workspace root
├── crates/
│   ├── ooo-types/         # Domain types (M0.1 in progress)
│   ├── ooo-store/         # Record log, pool, registry
│   ├── ooo-replay/        # Configuration materialization
│   ├── ooo-cli/           # Step 0 harness (`ooo` binary)
│   └── ooo-api/           # HTTP/gRPC (M0.6+) — not started
└── scripts/
```

Rhino connector and Esi live outside `ooo/crates/` (`new/esi/`, future `OOO for Rhino`).

Keep **core free of CAD dependencies**. Adapters live outside or in `adapters/`.

---

## Phase 0 — Substrate

### Goal

Prove the memory loop works without any UI:

```
submit_record → get_configuration → identical Configuration
pull_configuration → adapter export → exact model (Esi in Phase 0.5)
```

### Modules

#### 1. `ooo-types` — Domain model

| Component | Responsibility |
|-----------|----------------|
| IDs | `NodeId`, `RecordId`, `TimelineId`, `ProjectId` — ULID generation |
| Record | Immutable record struct matching `schemas/record.json` |
| Deltas | Geometry, material, spatial, relation channel types |
| SpatialEntity | Scene graph node + Configuration container |
| GeometryDescriptor | G0 fields minimum |
| Errors | Typed error enum for protocol codes |

**Deliverable:** Serde/JSON round-trip tests against `examples/*.json`.

#### 2. `ooo-store` — Persistence

| Component | Responsibility |
|-----------|----------------|
| **RecordLog** | Append-only per project; causal validation (predecessors exist) |
| **GeometryPool** | Content-addressed blob store; `has`, `put`, `get` by hash |
| **IdentityRegistry** | `native_ref → NodeId`; mint on first sighting |
| **TimelineIndex** | `timeline_id → head RecordId` |
| **ProjectStore** | Facade composing above for one project |

**Storage backends (Phase 0):**

| Store | Phase 0 choice | Why |
|-------|----------------|-----|
| Record log | SQLite table or append-only JSONL per project | Simple, debuggable |
| Geometry pool | Local filesystem `pool/sha256/ab/cdef...` | S3-compatible interface later |
| Registry | SQLite key-value | Same DB as records |

Abstract behind traits so S3/Postgres can swap in without changing core.

#### 3. `ooo-replay` — Materialization

| Component | Responsibility |
|-----------|----------------|
| **Replayer** | Load checkpoint (if any) + apply deltas → Configuration |
| **DeltaApplier** | Per-channel apply logic on in-memory Configuration |
| **InverseDeltas** | For rollback record generation (Phase 1) |

Phase 0: replay from genesis only (no checkpoints yet). Checkpoint support lands Phase 1.

#### 4. `ooo-intelligence` — G0 classification

| Component | Responsibility |
|-----------|----------------|
| **Classifier** | Bounds-only MOVED vs spatial change when G0 |
| **ChangeSummary** | Populate `record.change_summary` on submit |

Full G1 classification in Phase 3.

#### 5. `ooo-api` — Protocol surface

| Endpoint | Phase 0 |
|----------|---------|
| `POST /v1/projects` | Create project |
| `POST /v1/.../records` | submit_record |
| `GET /v1/.../configuration` | get_configuration |
| `GET /v1/.../pool/{hash}` | pool get |
| `HEAD /v1/.../pool/{hash}` | pool_has |
| `POST /v1/.../nodes/resolve` | resolve_node |

gRPC mirror via `proto/ooo/v1/service.proto` — implement in parallel or immediately after REST.

#### 6. `ooo-cli` — Verification tool

```bash
ooo project create --name demo
ooo record submit --file examples/submit-record-request.json
ooo config get --at head --out config.json
ooo record submit --file examples/record-minimal.json
ooo config diff --from rec_A --to rec_B
```

CLI is the Phase 0 test harness. No GUI required.

---

## Phase 0 Milestones

| # | Milestone | Done when |
|---|-----------|-----------|
| M0.1 | Types + schema validation | All examples validate; round-trip JSON |
| M0.2 | Record log append + read | submit_record persists; predecessors validated |
| M0.3 | Geometry pool | put/get/has; hash verification |
| M0.4 | Identity registry | native_ref resolves; NodeId minted |
| M0.5 | Replay to Configuration | get_configuration matches expected entity state |
| M0.6 | HTTP API | curl-based integration tests pass |
| M0.7 | CLI | End-to-end demo script in `scripts/demo-phase0.sh` |
| M0.8 | gRPC API | Same tests pass via proto client |

**Phase 0 exit criteria:**

- 1000-record replay < 2s (no checkpoint)
- submit_record p99 < 50ms (local, no blob upload)
- Pull configuration at any record returns exact SpatialEntity state
- Zero CAD dependencies in `ooo-core` / `ooo-store`

---

## Phase 1 — Temporal

| Module | Adds |
|--------|------|
| `ooo-lineage` | Timelines, markers, fork, rollback records |
| `ooo-checkpoint` | Periodic Configuration snapshots in pool |
| `ooo-replay` | Replay from nearest checkpoint |
| `ooo-api` | create_timeline, create_marker, rollback, get_diff |

**Exit criteria:** Fork two timelines, diverge, materialize both independently; marker pull works.

---

## Phase 2 — Cognition

| Module | Adds |
|--------|------|
| `ooo-memory` | attach_memory, cognition graph |
| `ooo-index` | Full-text search (SQLite FTS or Meilisearch) |
| `ooo-api` | attach_memory, get_memory, search |

**Exit criteria:** Decision attached days after record; searchable by query.

---

## Phase 3 — Reconciliation

| Module | Adds |
|--------|------|
| `ooo-reconcile` | Three-way merge, ConflictSet |
| `ooo-intelligence` | G1 descriptors + full ChangeClass |
| `ooo-api` | reconcile endpoint |

**Exit criteria:** Two timelines with non-overlapping node changes auto-unify; same-node geometry conflict surfaced.

---

## Phase 4 — Access

| Module | Adds |
|--------|------|
| `ooo-context` | assemble_context for agents |
| `ooo-index` | Vector embeddings (optional provider) |
| `ooo-auth` | API keys, roles |

---

## Phase 5 — Organizational

Multi-project, replication, tiered pool storage, cross-project search.

---

## Recommended Stack (suggestion, not requirement)

| Layer | Recommendation | Rationale |
|-------|----------------|-----------|
| Core language | **Rust** or **Go** | Performance, strong typing, good for storage services |
| API | REST (JSON) + gRPC | JSON for adapters; gRPC for streaming blobs |
| IDs | **ULID** | Sortable, unique, URL-safe |
| Blob upload | tus or chunked POST | Large mesh resumability |
| Search (Phase 2+) | SQLite FTS → Meilisearch | Progressive complexity |
| Deployment | Single binary + volume mounts → cloud object store | Local dev simplicity |

Esi adapter can be TypeScript, C++, or Rust depending on Esi's stack — only the SDK matters.

---

## Testing Strategy

| Layer | Tests |
|-------|-------|
| Types | Schema validation, JSON round-trip |
| Store | Append concurrency, pool dedup, registry resolution |
| Replay | Golden configurations: known record chains → expected Configuration |
| API | HTTP/gRPC integration against temp directories |
| Adapter (Esi) | Round-trip: native → submit → pull → native compare |

**Golden fixtures:** `tests/fixtures/chains/` — record sequences with expected configurations.

---

## Dependencies Between Modules

```mermaid
flowchart BT
    api[ooo-api]
    cli[ooo-cli]
    replay[ooo-replay]
    intel[ooo-intelligence]
    store[ooo-store]
    types[ooo-types]

    cli --> api
    api --> replay
    api --> store
    api --> intel
    replay --> store
    replay --> types
    intel --> types
    store --> types
```

---

## What to Build First (Week 1 order)

1. `ooo-types` from schemas
2. `ooo-store` RecordLog + GeometryPool (filesystem)
3. `ooo-replay` DeltaApplier
4. `ooo-cli` submit + get config
5. `ooo-api` HTTP wrapper
6. Proto + gRPC (can parallel week 2)

---

## Esi Integration Point

Phase 0.5: Esi adapter using `ooo-sdk` — see [adapters/esi.md](adapters/esi.md).

Esi should not block on Phase 1+. Basic capture + pull requires only Phase 0 API.

---

## Related

- [Architecture](architecture.md)
- [Protocol](protocol.md)
- [Binary: ooo-mesh-v1](binary/ooo-mesh-v1.md)
- [Proto](../proto/README.md)
