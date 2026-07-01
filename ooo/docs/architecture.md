# Architecture

OOO is a temporal geometric memory system composed of three internal layers, three storage backends, and a public protocol surface. It is designed from geometry and computer graphics — not from file systems or source control.

---

## System Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                         CLIENTS                                   │
│  Connectors (Rhino, …)    Esi platform    Firm tools    AI agents │
└────────────────────────────┬─────────────────────────────────────┘
                             │ OOO Protocol
┌────────────────────────────▼─────────────────────────────────────┐
│                         OOO CORE                                  │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │   Lineage   │  │    Diff &    │  │   Cognition Index     │  │
│  │   Engine    │  │ Intelligence │  │   & Search            │  │
│  └──────┬──────┘  └──────┬───────┘  └──────────┬────────────┘  │
│         └────────────────┼─────────────────────┘                 │
│                          │                                        │
│                   Scene Graph Store                               │
└──────────────────────────┼───────────────────────────────────────┘
                           │
┌──────────────────────────▼───────────────────────────────────────┐
│                      STORAGE SUBSTRATE                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ Record Store │  │ Geometry Pool│  │   Memory Index       │  │
│  │ (append log) │  │ (content-    │  │   (spatial, entity,  │  │
│  │              │  │  addressed)  │  │    cognition)        │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

---

## The Three Layers

### Layer 1 — Geometric Substrate

Grounded in scene graphs, geometry buffers, and spatial frames.

| Component | Role |
|-----------|------|
| **Scene graph** | SpatialEntities and Relations — the coordinate system all adapters translate into |
| **Geometry pool** | Content-addressed blobs for meshes, surfaces, curves |
| **Identity registry** | NodeId ↔ native_ref resolution per project |

OOO does not model geometry. It stores and indexes it. CAD kernels and clients do the modeling.

### Layer 2 — Temporal Layer

Grounded in event records, causal lineage, and configuration replay.

| Component | Role |
|-----------|------|
| **Record store** | Append-only log of immutable records |
| **Lineage engine** | Timelines, markers, reconciliation, rollback |
| **Materializer** | Replay records → Configuration, with checkpoint acceleration |

History is always forward. Rollback creates a new record. Nothing is deleted.

### Layer 3 — Cognition Layer

Grounded in design rationale, knowledge graphs, and provenance.

| Component | Role |
|-----------|------|
| **Memory graph** | Intent, decisions, comments, reviews cross-linked to records and entities |
| **Search indices** | Spatial, entity, temporal, cognition |
| **Context assembler** | Structured memory packages for AI agents |

Memory accretes over time. Cognition can be attached retroactively.

---

## Organizational Hierarchy

```
Organization
  └── Project
        ├── Identity Registry
        ├── Timelines[]
        │     └── Records[]  (DAG via predecessors)
        ├── Markers{}
        └── Permissions
```

Multi-project organizational memory is a Phase 5 capability. Phase 0 starts at single-project scope.

---

## Data Flow

### Write path (submit record)

```
1. Adapter completes design transaction locally
2. Adapter computes channel deltas (geometry, material, spatial, relation)
3. Adapter resolves native_refs → NodeIds via registry
4. Adapter computes GeometryDescriptors for changed entities
5. Adapter canonicalizes geometry, hashes, uploads new blobs (skip if pool has hash)
6. Adapter calls submit_record
7. OOO appends record (~5ms)
8. OOO updates timeline head
9. OOO returns record_id immediately
10. Background: index update, checkpoint eval, cognition embed
```

Write is always fast. Heavy work is asynchronous.

### Read path (pull configuration)

```
1. Client calls pull_configuration(record_id | marker | timeline_head)
2. OOO finds nearest checkpoint before target record
3. OOO loads checkpoint Configuration
4. OOO replays records from checkpoint → target
5. OOO returns Configuration + node_map for target tool
6. Adapter materializes native model from Configuration
```

Read pays the replay cost. Most records are never pulled.

### Search path

```
1. Client or agent calls search(query) or assemble_context(query)
2. OOO queries indices — no geometry materialization
3. Returns matching records, entities, cognition objects, or assembled context
```

---

## Engines

### Lineage engine

Manages timelines, markers, and the record DAG.

- **Create timeline** — fork from any record
- **Advance timeline** — append record with timeline head as predecessor
- **Reconcile** — create record with 2+ predecessors, run three-way unification
- **Rollback** — append record with inverse deltas to target configuration
- **Label marker** — name a record for human reference

### Diff and intelligence engine

Computes and classifies changes.

- **Channel diff** — geometry, material, spatial, relation per record
- **Change classification** — compare GeometryDescriptors → ChangeClass
- **Configuration diff** — compare two configurations for pull/preview
- **Conflict detection** — per-node, per-channel on reconciliation

### Cognition index

Indexes memory objects for retrieval.

- Full-text search over intent, decisions, comments
- Vector embeddings for semantic search (Phase 4)
- Entity and spatial indices for geometric queries
- Temporal index for timeline traversal

---

## Reconciliation

When two timelines diverge from a common ancestor and need to be unified:

```
base   = common ancestor record
ours   = timeline A head
theirs = timeline B head

For each NodeId in union(ours, theirs, base):
  only ours changed same channel    → take ours
  only theirs changed same channel  → take theirs
  both changed same channel         → CONFLICT
  one added, other unchanged        → take addition
  one removed, other modified       → CONFLICT
```

Conflicts are not failures. A reconciliation record with unresolved conflicts is a valid object. Resolution is itself a record.

```
Conflict {
  node_id
  channel:  geometry | material | spatial | relation
  base_value, ours_value, theirs_value
  resolution?: Resolution
}
```

---

## Adapter Boundary

OOO never imports CAD software. Adapters are plugins that translate.

| Direction | Adapter responsibility | OOO responsibility |
|-----------|---------------------|---------------------|
| **Outbound** (CAD → OOO) | Map native entities to SpatialEntities; capture transactions as deltas; submit records | Store, index, maintain lineage |
| **Inbound** (OOO → CAD) | Materialize Configuration to native format; map NodeIds to native entities | Replay records, serve Configuration |

The protocol is the contract. Any tool that implements it can connect.

---

## Multi-Tenancy and Permissions

| Scope | Access |
|-------|--------|
| **Project** | Team members on that project |
| **Organization** | Cross-project search, firm-wide memory (Phase 5) |
| **Agent** | Scoped API keys with read / write / attach_memory permissions |

---

## Build Phases

| Phase | Delivers | Intelligence |
|-------|----------|--------------|
| **0 — Substrate** | Record store, geometry pool, identity registry, submit/pull API | G0 |
| **1 — Temporal** | Timelines, markers, rollback, checkpoints, channel diffs | G0 |
| **2 — Cognition** | attach_memory, memory graph, full-text search | G0 |
| **3 — Reconciliation** | Multi-predecessor records, conflict detection and resolution | G1 |
| **4 — Access** | assemble_context, semantic search, agent API keys | G1–G2 |
| **5 — Organizational** | Multi-project, cross-project search, replication | G2 |

The Rhino connector is the first protocol client at Phase 0. OOO Phases 0–2 should be stable before connectors depend on them beyond basic record capture. The Esi platform layers on top for hosted projects (Step 4+).

---

## Open Design Decisions

Full ADRs in [decisions/](decisions/README.md).

| ADR | Question | Status |
|-----|----------|--------|
| [001](decisions/001-node-id-ownership.md) | NodeId stability | **Accepted** |
| [002](decisions/002-record-granularity.md) | Record granularity | **Accepted** |
| [003](decisions/003-content-addressed-geometry-pool.md) | Geometry pool | **Accepted** |
| [007](decisions/007-geometric-intelligence-primitive.md) | Intelligence primitive | **Accepted** |
| [004](decisions/004-parametric-relations.md) | Parametric relations | **Proposed** |
| [005](decisions/005-offline-sync.md) | Offline sync | **Proposed** |
| [006](decisions/006-concurrent-submit.md) | Concurrent submit | **Proposed** |

See [Geometry Descriptor Spec](geometry-descriptor-spec.md) and [schemas/](../schemas/) for canonical formats.
