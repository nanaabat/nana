# Storage

OOO must handle projects where a single model is gigabytes, hundreds of records are created daily, and every point in history must be reconstructable. The architecture achieves this by storing **evolution, not models**.

> A Record is a pointer to change, not a copy of the model.

---

## The Problem

```
300 records/day × 2 GB full model = 600 GB/day per project   ← unusable
300 records/day × 3 KB metadata  = 900 KB/day metadata      ← tractable
+ only changed geometry blobs                                ← tractable
```

Records stay small. Geometry is stored once and shared. Configurations are computed on demand.

---

## Three Stores

```
┌─────────────────┐   ┌──────────────────┐   ┌─────────────────┐
│  Record Store   │   │  Geometry Pool   │   │  Memory Index   │
├─────────────────┤   ├──────────────────┤   ├─────────────────┤
│ metadata        │   │ meshes           │   │ spatial tree    │
│ delta refs      │   │ surfaces         │   │ entity props    │
│ node IDs        │   │ curves           │   │ cognition embed │
│ lineage links   │   │ checkpoints      │   │ change classes  │
│ change summary  │   │ (content-hash)   │   │                 │
├─────────────────┤   ├──────────────────┤   ├─────────────────┤
│ ~2–50 KB/record │   │ only what changed│   │ derived async   │
└─────────────────┘   └──────────────────┘   └─────────────────┘
```

| Store | Technology direction | Access pattern |
|-------|---------------------|----------------|
| **Record store** | Append-only event log, partitioned by project | Sequential write, causal read |
| **Geometry pool** | Content-addressed object storage (S3-compatible) | Write-once, random read |
| **Memory index** | Full-text + vector + spatial index per org | Query-optimized |

---

## What a Record Stores

```
Record (~2–50 KB typical)
├── id, predecessors, timeline, actor, timestamp     ~200 bytes
├── geometry_delta:  [{ node_id, old_ref, new_ref }]   ~100 bytes/entity
├── spatial_delta:   [{ node_id, old_T, new_T }]        ~64 bytes/entity
├── material_delta: [{ node_id, prop, old, new }]      ~50 bytes/entity
├── change_summary: [{ node_id, ChangeClass }]         ~50 bytes/entity
└── memory: { intent, decisions }                      variable, usually small
```

A record that moves one wall: **~2 KB, zero new geometry blobs**.

A record that imports 300 entities: **~50 KB metadata** + up to 300 new blobs (unavoidable, but deduplicated and stored once).

---

## Content-Addressed Geometry Pool

Every geometry buffer is stored once, keyed by hash of canonical bytes.

```
On submit:
  adapter → canonical buffer → hash → check pool
    exists  → reference handle only, skip upload
    missing → upload once, store at hash

Pool:
  "sha256:a1b2c3..." → <mesh bytes>
  "sha256:d4e5f6..." → <mesh bytes>
```

### What content-addressing guarantees

| Guarantee | Confidence |
|-----------|------------|
| Immutable blob references | Very high |
| Exact reconstruction | Very high |
| Dedup for unchanged geometry | Very high |
| Dedup for instancing | Very high |
| Dedup across forked timeline prefixes | Very high |
| Dedup across different CAD tools | Low — different tessellation/encoding |
| Geometric equivalence detection | Not applicable — use NodeId and descriptors |

Content-addressing is a **storage primitive**, not a geometric intelligence primitive. It does not replace NodeId for identity or GeometryDescriptor for understanding.

### Canonical buffer contract

Adapters produce canonical geometry before hashing:

```
Native geometry
  → extract committed shape for this transaction
  → canonical format (OOO spec):
      defined vertex layout
      quantized floats (domain-appropriate precision)
      consistent winding and index order
      normalized units (meters)
  → hash(canonical_bytes) → pool address
  → upload only if pool does not have this hash
```

OOO verifies `hash(uploaded_bytes) == declared_hash` on ingest.

### Quantization guidance

| Domain | Precision |
|--------|-----------|
| Architecture / BIM | 0.1 mm – 1 mm |
| Mechanical | 1 μm – 10 μm |
| Conceptual / massing | 10 mm |

Tolerance must be tighter than design/manufacturing tolerance for the domain. Over-quantization causes false dedup.

---

## Copy-on-Write Deltas

Each record stores only what changed.

```
Configuration at R5 (1000 nodes):

R1: create wall-42     → +1 node, +1 blob
R2: material → CLT     → material delta only
R3: move wall-42       → spatial delta only
R4: add door-17        → +1 node, +1 blob
R5: resize wall-42     → 1 new blob (old blob kept for R4 state)
```

Nothing is copied unless it changed. Old blobs remain in the pool as long as any record or checkpoint references them.

---

## Checkpoints

Replaying thousands of records from genesis is slow. Checkpoints are periodic full Configuration snapshots stored in the geometry pool.

```
R1 → ... → R500 [CHECKPOINT] → ... → R1000 [CHECKPOINT] → R1200 (head)

Materialize R1200:
  load checkpoint@R1000  +  replay R1001→R1200  ≈ 200 small deltas
```

### Checkpoint policy (internal, invisible to clients)

- Auto-checkpoint every N records (200–500)
- Auto-checkpoint on timeline head after reconciliation
- Auto-checkpoint on marker creation
- Never checkpoint on every record

Checkpoints trade storage for read speed. OOO balances automatically.

---

## Lazy Materialization

| Operation | Materializes full Configuration? |
|-----------|----------------------------------|
| `submit_record` | No |
| `attach_memory` | No |
| `search` | No — uses index |
| `get_configuration` | Yes — on demand |
| `pull_configuration` | Yes — on demand |

Most records are never pulled. OOO only computes what is requested.

---

## Channel Separation and Storage Cost

| Change type | Record size | New blobs |
|-------------|-------------|-----------|
| Move entity | ~200 bytes | 0 |
| Change material | ~100 bytes | 0 |
| Resize entity | ~300 bytes | 1 |
| Add instanced copy | ~150 bytes | 0 (references prototype) |
| Import 300 entities | ~50 KB | up to 300 (deduped) |

Most design activity is spatial and material iteration — the majority of records are tiny and geometry-free.

---

## Instancing

```
Prototype: window-type-A  →  sha256:win001  (500 KB, stored once)

40 instances → 40 spatial deltas referencing same prototype
             → 500 KB total, not 20 MB
```

Prototype mutation stores one new blob. All instances reflect the change on next materialization.

---

## Async Write Pipeline

```
Client                    OOO Core                 Background
  │                          │                         │
  │── submit_record ────────→│ append record (sync)    │
  │←── record_id ────────────│                         │
  │                          │── queue ───────────────→│ blob verify
  │                          │                         │ index update
  │                          │                         │ checkpoint eval
  │                          │                         │ cognition embed
```

Geometry blob upload can run in parallel with record append. The record references the handle; the blob may arrive moments later. OOO marks the record as `pending_blobs` until verified.

---

## Garbage Collection

```
For each blob in pool:
  referenced by any record delta (any timeline, any history point) → keep
  referenced by any checkpoint                                    → keep
  otherwise                                                         → eligible for archive
```

History blobs are sacred. Only unreferenced blobs are reclaimed.

### Tiered storage (organizational scale)

| Tier | Contents | Backend |
|------|----------|---------|
| **Hot** | Recent blobs, active project checkpoints | SSD |
| **Warm** | Older blobs, archived checkpoints | Object storage |
| **Cold** | Completed project history | Archive storage |

---

## Storage Estimates

Active project: 1,000 nodes, 200 records/day, transaction granularity.

| Component | Daily | Yearly |
|-----------|-------|--------|
| Record metadata (~3 KB avg) | 600 KB | ~220 MB |
| New geometry blobs (~20 changes/day) | ~40 MB | ~15 GB |
| Checkpoints (every 200 records) | ~50 MB | ~18 GB |
| Memory index | — | ~500 MB |
| **Total** | **~90 MB/day** | **~33 GB/year** |

Compared to full model per record: **~7,000× reduction**.

Dedup effectiveness varies (60–80% single-tool, 20–40% multi-tool). The architecture wins even at 0% dedup because records never carry full geometry.

---

## On-Disk Project Layout (local / Mode A)

Canonical layout for a single project. OEMs map `pool/` to their blob API; record schema stays identical. See [ADR-008](decisions/008-deployment-modes.md).

```
my-project.ooo/
├── project.json          # project_id, name, protocol version
├── records/              # append-only log (JSONL or SQLite)
├── pool/                 # content-addressed blobs (sha256/ab/cdef...)
├── registry/             # native_ref → NodeId
└── checkpoints/          # optional replay cache
```

| Path | Owner | OEM note |
|------|-------|----------|
| `records/` | OOO | Same schema on customer DB in embed mode |
| `pool/` | OOO via `BlobStore` | Dropbox/OneDrive replace with their blob API |
| `registry/` | OOO | Co-located with records |
| `checkpoints/` | OOO | Optional; performance only |

---

## Performance Targets

| Operation | Target | Mechanism |
|-----------|--------|-----------|
| `submit_record` | < 50 ms | Append small record, async everything else |
| `get_configuration` (near head) | < 500 ms | Checkpoint + short replay |
| `get_configuration` (old marker) | < 2 s | Checkpoint + longer replay |
| `pull_configuration` + export | < 5 s | Materialize + adapter serialize |
| `search` / `assemble_context` | < 200 ms | Index only |

---

## Rules

1. Records store references, never geometry bytes.
2. Geometry pool is content-addressed — store once per unique canonical buffer.
3. Deltas are copy-on-write — only changed channels per record.
4. Checkpoints are periodic, not per-record.
5. Materialization is lazy — only on pull or explicit configuration request.
6. Writes are async — clients do not wait for indexing.
7. Instancing shares geometry across all references to a prototype.
8. GC reclaims only unreferenced blobs.
9. OOO verifies content hashes on upload.
10. Adapters produce canonical bytes; OOO does not canonicalize on behalf of clients.

---

## What Never Enters the Pool

| Data | Storage |
|------|---------|
| Parametric definitions | Scene graph relation delta (structured, small) |
| 2D curves and dimensions | Lightweight vector buffers or structured data |
| Instance placements | Spatial delta only |
| Material properties | Material delta / appearance ref |
| Cognition (intent, decisions) | Memory index |

Heavy tessellated meshes enter the pool. Parametric source-of-truth stays in the scene graph.
