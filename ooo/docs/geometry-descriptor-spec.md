# Geometry Descriptor Specification

This document defines how OOO understands geometry without loading full blobs: the `GeometryDescriptor`, canonical geometry buffers, topology signatures, change classification, and intelligence levels G0–G2.

**Spec version:** `0.1.0-draft`

Related: [Primitives](primitives.md) · [Storage](storage.md) · [schemas/](../schemas/)

---

## Purpose

OOO separates three concerns:

| Concern | Mechanism | Question |
|---------|-----------|----------|
| Identity | `NodeId` | What object is this? |
| Storage | `GeometryRef` (content hash) | What bytes define its shape? |
| Intelligence | `GeometryDescriptor` | What kind of shape is it, and how did it change? |

The descriptor is computed by the **adapter on submit**, stored on the record and indexed for search. OOO may re-verify bounds from the pool but does not recompute full descriptors without the adapter.

---

## Intelligence Levels

### G0 — Spatial presence (Phase 0)

Required for all adapters at launch.

```yaml
GeometryDescriptor:
  bounds: AABB                    # required
  metrics: {}                     # optional, may be empty
  topology: { class: "unknown" }  # minimum placeholder
```

**Enables:** spatial index, entity-level history, channel-separated deltas, basic search.

### G1 — Shape intelligence (Phase 1–3)

Required for reconciliation and change reports.

```yaml
GeometryDescriptor:
  bounds: AABB                    # required
  metrics: Metrics                # required where computable
  topology: TopologySignature     # required
```

**Enables:** change classification, volume/area tracking, smart reconciliation, AI summaries without meshes.

### G2 — Generative intelligence (Phase 3+)

Geometry may be a parametric definition instead of or in addition to a pool reference.

```yaml
geometry:
  type: parametric | buffer | hybrid
  parametric?: ParametricDef
  buffer?: GeometryRef
  descriptor: GeometryDescriptor  # always computed from committed output
```

**Enables:** parameter-driven reasoning, regeneration-aware memory, constraint references.

---

## AABB (Axis-Aligned Bounding Box)

All bounds are in **world space** after applying the entity's `transform` at commit time.

```yaml
AABB:
  min: [x, y, z]    # meters, float64
  max: [x, y, z]    # meters, float64
```

### Rules

- Units are always **meters** (adapters convert on export)
- `min` ≤ `max` on every axis
- For unbounded 2D entities (infinite construction line), use a large sentinel documented per adapter; flag `bounds: approximate: true`
- Empty geometry (annotation point) may use degenerate bounds where `min == max`

---

## Metrics

```yaml
Metrics:
  volume:         float   # m³ — solids and closed meshes
  surface_area:   float   # m² — surfaces and shells
  length:         float   # m — curves, walls as linear elements
  perimeter:      float   # m — closed 2D profiles
  area:           float   # m² — 2D filled regions
```

### Applicability by GeometricClass

| GeometricClass | Required metrics | Optional |
|----------------|------------------|----------|
| `solid` | volume, surface_area | — |
| `shell` | surface_area | volume (if closed) |
| `mesh-closed` | volume, surface_area | — |
| `mesh-open` | surface_area | — |
| `surface` | surface_area | — |
| `curve` | length | — |
| `profile` | area, perimeter | — |
| `point` | — | — |
| `annotation` | — | length (dimensions) |
| `assembly` | bounds only (union of children) | aggregated metrics |

Adapters set unavailable metrics to `null`. OOO does not infer metrics from blobs in G0.

---

## TopologySignature

Lightweight shape classification — not full mesh isomorphism.

```yaml
TopologySignature:
  class: TopologyClass
  genus: int | null           # null if unknown or not applicable
  component_count: int          # ≥ 1
  euler_characteristic: int | null
  fingerprint: string | null    # simhash of canonical mesh — similarity only
```

### TopologyClass enum

| Value | Meaning |
|-------|---------|
| `prism` | Extrusion-like solid with planar caps |
| `shell` | Thin-walled enclosed surface |
| `mesh-closed` | Watertight triangle/polygon mesh |
| `mesh-open` | Non-watertight mesh |
| `surface` | NURBS or analytic surface |
| `curve` | Open or closed curve |
| `profile` | Closed 2D loop |
| `point` | Degenerate single point |
| `compound` | Multiple disconnected components of mixed class |
| `unknown` | G0 placeholder |

### Fingerprint rules

- Computed from **canonical mesh** (see Geometry Buffer Spec), not native format
- Used for import matching hints only — **never** for identity or pool keys
- Algorithm: SimHash or MinHash over sorted face-normal buckets (documented in `schemas/geometry-descriptor.json`)
- Two fingerprints similar → suggest link to existing NodeId; human or adapter confirms

---

## Change Classification

OOO classifies mutations by comparing before/after descriptors and transforms. Classification runs on `submit_record` when G1 descriptors are present.

### Input

```
before: { descriptor, transform, appearance_ref }
after:  { descriptor, transform, appearance_ref }
channels_changed: { geometry, material, spatial, relation }
```

### Algorithm (ordered)

```
1. If entity created        → CREATED
2. If entity removed        → REMOVED
3. If only material channel → MATERIAL_ONLY
4. If only spatial channel:
     metrics equal + topology.class equal → MOVED
     else                                   → MOVED_DEFORMED (unusual — flag)
5. If geometry channel:
     topology.class differs                 → RETOPOLOGIZED or REPLACED
     metrics scale uniformly (±ε)          → RESIZED
     metrics change non-uniformly           → DEFORMED
     topology.class same, metrics ~equal    → REPLACED (handle swap, same class)
6. If multiple channels     → classify primary by geometry > spatial > material
```

### ChangeClass enum

| Class | Meaning |
|-------|---------|
| `CREATED` | Entity first appeared |
| `REMOVED` | Entity removed from configuration |
| `MOVED` | Rigid transform change only |
| `RESIZED` | Uniform scale or single-parameter metric change |
| `DEFORMED` | Non-uniform shape change, same topology class |
| `RETOPOLOGIZED` | Topology class changed |
| `REPLACED` | Discontinuous geometry swap |
| `MATERIAL_ONLY` | Appearance changed, descriptor unchanged |
| `RELATION_ONLY` | Hierarchy/constraint changed, descriptor unchanged |
| `MOVED_DEFORMED` | Spatial change with unexpected metric drift — review flag |

### Metrics delta on record

```yaml
ChangeSummary:
  node_id: NodeId
  class: ChangeClass
  metrics_delta:
    volume:       { before, after, delta, delta_pct }
    surface_area: { before, after, delta, delta_pct }
    length:       { before, after, delta, delta_pct }
```

Epsilon for "equal" comparisons: `1e-6` relative tolerance on metrics, unless adapter declares coarser precision.

---

## Canonical Geometry Buffer

Adapters produce canonical bytes before hashing. OOO verifies `sha256(bytes) == declared_hash`.

### Format identifiers

| Format ID | Contents |
|-----------|----------|
| `ooo-mesh-v1` | Indexed triangle mesh |
| `ooo-curve-v1` | Polyline / NURBS control points |
| `ooo-profile-v1` | Closed 2D polygon |
| `ooo-brep-v1` | Serialized boundary representation (future) |

### ooo-mesh-v1 layout

```
Header:
  magic:      "OOOM" (4 bytes)
  version:    uint16 = 1
  precision:  float64  — quantization grid in meters
  vertex_count: uint32
  index_count:  uint32
  attributes:   uint32 bitmask ( normals | uvs | colors )

Vertices:
  For each vertex:
    x, y, z:  float64 quantized to precision grid
    [optional attributes per bitmask]

Indices:
  uint32 triangle list, consistent winding (CCW outward)

Footer:
  content_hash: sha256 of bytes before footer (verified by OOO)
```

### Canonicalization steps (adapter)

1. Tessellate to target tolerance (adapter declares tolerance in record provenance)
2. Convert units to meters
3. Quantize vertex coordinates to `precision` grid
4. Weld vertices within `precision` distance
5. Sort vertices by `(x, y, z)` for stable ordering
6. Remap indices
7. Compute consistent outward winding
8. Serialize to `ooo-mesh-v1`
9. Hash serialized bytes

### Precision by domain

| Domain | Default precision | Tessellation tolerance |
|--------|-------------------|------------------------|
| Architecture / BIM | 0.0001 m (0.1 mm) | 1–5 mm |
| Mechanical | 0.000001 m (1 μm) | 0.01–0.1 mm |
| Conceptual | 0.001 m (1 mm) | 10–50 mm |

---

## ParametricDef (G2)

Parametric geometry is stored in the scene graph, not the pool. The pool holds the **committed tessellation** at submit time.

```yaml
ParametricDef:
  kind: extrusion | revolve | sweep | loft | boolean | graph | custom
  parameters: { string: Value }
  dependency_edges: [{ from: NodeId | param, to: NodeId | param, type: drives | references }]
  expression_ref: string | null    # optional script/graph URI
  solver: string | null            # "grasshopper", "esi-parametric", etc.
```

### Rules

- OOO stores parametric defs; OOO does **not** execute them
- On pull, adapter receives parametric def + committed buffer; adapter chooses regen or buffer
- Descriptor is always computed from **committed output** at submit time
- Parameter change → geometry channel delta + updated ParametricDef

---

## Adapter Compliance Matrix

| Capability | G0 | G1 | G2 |
|------------|----|----|-----|
| bounds on every geometry entity | required | required | required |
| metrics | optional | required per class | required |
| topology.class | `unknown` ok | required | required |
| topology.fingerprint | — | recommended | recommended |
| canonical buffer on geometry change | required | required | required |
| pool_has before upload | required | required | required |
| ParametricDef on parametric entities | — | — | required |

---

## OOO Core Responsibilities

| Task | Owner |
|------|-------|
| Verify content hash on upload | OOO |
| Store descriptor on record | OOO |
| Index descriptor fields | OOO |
| Classify change (G1+) | OOO |
| Canonicalize native geometry | Adapter |
| Compute metrics and topology | Adapter |
| Regenerate parametric geometry | Adapter |

---

## Validation Errors

| Code | Cause |
|------|-------|
| `DESCRIPTOR_BOUNDS_INVALID` | min > max or NaN |
| `DESCRIPTOR_METRICS_MISSING` | G1 adapter omitted required metric |
| `BUFFER_HASH_MISMATCH` | bytes don't match declared hash |
| `BUFFER_FORMAT_UNKNOWN` | format id not recognized |
| `BUFFER_PRECISION_TOO_COARSE` | precision looser than project minimum |
| `CLASSIFICATION_UNAVAILABLE` | geometry channel changed but no G1 descriptor |

---

## Examples

### Move only (spatial channel)

```
Before: bounds [0,0,0]–[10,0.3,3], volume 9.0, transform T1
After:  bounds [2,0,0]–[12,0.3,3], volume 9.0, transform T2
→ MOVED, metrics_delta: none
→ 0 new geometry blobs
```

### Material only

```
Before: appearance concrete
After:  appearance CLT
Descriptor unchanged
→ MATERIAL_ONLY
→ 0 new geometry blobs
```

### Resize wall

```
Before: volume 9.0 m³, topology.class prism
After:  volume 12.0 m³, topology.class prism, new geometry ref
→ RESIZED, metrics_delta: volume +33%
→ 1 new blob in pool
```
