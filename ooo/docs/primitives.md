# Primitives

Before writing code, OOO must define its atomic units. Four primitives compose the foundation of geometric memory. Each solves a different problem. None substitutes for another.

```
┌─────────────────────────────────────────────────────────────┐
│  RECORD           A moment in design evolution            │
│                   Atomic unit of memory                     │
├─────────────────────────────────────────────────────────────┤
│  NODE ID          The same object across time and tools     │
│                   Atomic unit of identity                   │
├─────────────────────────────────────────────────────────────┤
│  SPATIAL ENTITY   A thing OOO understands in space          │
│  + DESCRIPTOR     Atomic unit of geometric intelligence     │
├─────────────────────────────────────────────────────────────┤
│  GEOMETRY REF     The committed shape bytes                 │
│  (content hash)   Atomic unit of storage                    │
└─────────────────────────────────────────────────────────────┘
```

---

## Record

The atomic unit of geometric memory.

A **Record** is the smallest indivisible, immutable, causally linked unit that captures one completed design transaction — what changed, where it sits in lineage, and optionally why.

```
Record {
  id: RecordId
  predecessors: RecordId[]       // 1 = linear; 2+ = reconciliation
  timeline: TimelineRef
  timestamp: Time
  actor: ActorRef

  transaction: {
    kind: "atomic" | "macro"
    label?: string
  }

  deltas: {
    geometry?:  GeometryDelta
    material?:  MaterialDelta
    spatial?:   SpatialDelta
    relation?:  RelationDelta
  }

  change_summary?: ChangeSummary[]   // classified by geometric intelligence

  memory?: {
    intent?:    Intent
    decisions?: Decision[]
    comments?:  Comment[]
    reviews?:  Review[]
  }

  provenance: {
    source: ToolRef
    session?: SessionRef
  }
}
```

### Rules

- **Immutable.** Records are never edited. Corrections are new records.
- **Append-only.** History is never deleted.
- **One transaction = one record.** A transaction completes at command end, tool release, or explicit commit. Raw events (mousemove, keystroke) are buffered by the adapter and never sent.
- **Cognition is optional at creation.** Intent and decisions can be attached later via `attach_memory`.
- **Rollback is a record.** Restoring a prior state creates a new record with inverse deltas. Nothing is destroyed.

### What a record is not

- Not a file save
- Not a full model snapshot
- Not a screen capture

### Derived concepts

| Concept | Definition |
|---------|------------|
| **Configuration** | Materialized scene graph at a record, computed by replay |
| **Marker** | Named label pointing to a record ("Schematic Design approved") |
| **Timeline** | Named lineage of records; head pointer to latest record |
| **Reconciliation** | A record with 2+ predecessors that unifies diverged timelines |

---

## NodeId

The atomic unit of identity.

A **NodeId** is the stable, immutable identifier for a design object across time, timelines, and tools. A wall that is edited, moved, forked into two options, and reconciled remains the same NodeId throughout.

### Ownership model (hybrid)

- **OOO owns canonical NodeId.** Minted on first appearance in a project.
- **Adapters own native references.** Per-tool handles mapped to NodeId.

```
Node {
  id: NodeId                              // OOO-assigned, immutable
  native_refs: {
    "esi:uuid-1":    EntityHandle,
    "revit:abc123":  ElementId,
    "rhino:def456":  ObjectId
  }
}
```

### Identity registry

OOO maintains per project:

```
native_ref  →  NodeId
NodeId      →  { native_refs, kind, created_in_record }
fingerprint →  NodeId[]   // candidates only, not authoritative
```

Resolution on submit: adapter sends `native_ref` → OOO resolves to existing NodeId or mints new.

Materialization on pull: OOO sends `NodeId` + configuration → adapter resolves to native entity or creates new.

### Rules

- **Timeline-invariant.** Forking does not copy NodeIds. Both timelines reference the same identities.
- **Never deleted.** Removed entities are marked `removed` in deltas. The NodeId remains in the registry for history traversal.
- **Split, merge, copy** are relation deltas — not ID reassignment.

### Split and merge behavior

| Operation | NodeId behavior |
|-----------|-----------------|
| Resize entity | Same NodeId, geometry delta |
| Split into two | Original kept on one; new NodeId for the other; `split_from` relation |
| Join two entities | Survivor keeps NodeId; absorbed marked `merged_into` |
| Delete entity | Marked removed; NodeId preserved in registry |
| Copy/paste instance | New NodeId; `instances` relation to prototype |

---

## SpatialEntity

The atomic unit of geometric intelligence.

A **SpatialEntity** is the smallest unit OOO **understands** in space — not just stores. It is a node in the scene graph with typed geometric class, a computed descriptor, and separable channels for shape, appearance, and placement.

```
SpatialEntity {
  node_id:     NodeId
  kind:        EntityKind          // Wall, Slab, Beam, Layer, Dimension, Mesh, ...
  class:       GeometricClass      // solid, surface, curve, annotation, assembly, instance

  descriptor:  GeometryDescriptor  // intelligence — see below

  geometry:    GeometryRef         // pool reference or parametric def
  appearance:  AppearanceRef
  transform:   Transform
  relations:   Relation[]
}
```

### Scene graph

SpatialEntities form a scene graph with relations:

```
Relation {
  type: RelationKind    // contains, instances, references, constrains, annotates
  source: NodeId
  target: NodeId
  params: PropertyBag
}
```

A **Configuration** is the full set of SpatialEntities and Relations at a point in time. It is always derived by replaying records — never stored as source of truth.

### Instancing

Prototype geometry is stored once. Instances reference the prototype via `instances` relations with independent transforms. A prototype mutation affects all instances on next materialization.

---

## GeometryDescriptor

The intelligence attached to a SpatialEntity. Computed by the adapter on submit. Stored alongside the geometry reference. Small (~200 bytes). Updated only when the geometry channel changes.

```
GeometryDescriptor {
  bounds:    AABB
  metrics: {
    volume?:        float
    surface_area?:  float
    length?:        float
  }
  topology: TopologySignature
}

TopologySignature {
  class:             "prism" | "shell" | "mesh-closed" | "mesh-open" | "curve" | "point"
  genus?:            int
  component_count:   int
  fingerprint?:      SimHash    // similarity hint only, not identity
}
```

### Intelligence levels

| Level | Fields | Enables |
|-------|--------|---------|
| **G0** | kind, class, bounds | Spatial index, entity-level history, channel diffs |
| **G1** | + metrics, topology signature | Change classification, volume tracking, smart reconciliation |
| **G2** | + parametric definitions | Parameter-driven reasoning, regeneration-aware memory |

Descriptor fields are optional at G0 and filled progressively as adapters mature. The schema slot exists from day one.

### Change classification

OOO classifies every geometry-channel mutation by comparing descriptors:

```
ChangeClass:
  CREATED
  REMOVED
  MOVED          // transform changed, metrics same
  RESIZED        // metrics changed uniformly, topology class same
  DEFORMED       // metrics changed non-uniformly
  RETOPOLOGIZED  // topology class changed
  REPLACED       // discontinuous change
  MATERIAL_ONLY  // descriptor unchanged
```

Classification is stored in `Record.change_summary` and indexed for search.

---

## GeometryRef

The atomic unit of storage.

A **GeometryRef** points to committed shape data in the content-addressed geometry pool. Records never contain geometry bytes.

```
GeometryRef {
  content_hash:  "sha256:..."       // pool key
  format:        "ooo-mesh-v1" | "ooo-brep-v1" | "ooo-curve-v1"
  byte_length:   int
  bounds:        AABB
  precision:     float             // quantization grid used by adapter
}
```

### Content-addressing

- Same canonical bytes → same hash → store once
- Different bytes → different hash → new blob
- OOO verifies hash on upload; adapter produces canonical bytes

Content-addressing guarantees **immutability and exact reconstruction**. Deduplication is a bonus that works reliably for unchanged geometry, instancing, and shared timeline prefixes — not for cross-tool semantic equivalence.

**NodeId** answers "what object is this?"  
**GeometryRef** answers "what bytes define its current shape?"  
**GeometryDescriptor** answers "what kind of shape change happened?"

---

## Delta Channels

Design changes are not uniform. OOO separates them into four independent channels:

### Geometry delta — shape changed

```
GeometryDelta {
  created:  [{ node_id, geometry_ref, kind }]
  removed:  [node_id]
  modified: [{ node_id, old_ref, new_ref }]
}
```

### Material delta — appearance changed, shape did not

```
MaterialDelta {
  modified: [{ node_id, property, old_value, new_value }]
}
```

### Spatial delta — position changed, shape and material did not

```
SpatialDelta {
  moved: [{ node_id, old_transform, new_transform }]
}
```

### Relation delta — structure changed

```
RelationDelta {
  added:    [Relation]
  removed:  [RelationId]
  modified: [{ relation_id, field, old, new }]
}
```

A single transaction may produce any combination of channels. The adapter bundles them into one record.

---

## Cognition Objects

Memory objects attach to records and scope to entities. They form a knowledge graph cross-linked to the temporal layer.

```
Intent {
  statement:   string
  scope:       NodeId[] | "project"
  author, timestamp
}

Decision {
  question:      string
  chosen:        string
  alternatives:  string[]
  rationale:     string
  evidence:      RecordRef[]
}

Comment {
  body:       string
  node_refs:  NodeId[]
}

Review {
  status:     approved | rejected | needs_revision
  notes:      string
  reviewer:   ActorRef
}
```

### Memory accretes

Geometry is captured at the moment of action. Cognition often arrives later. `attach_memory(record_id, decision)` is a valid operation days or months after the record was created.

---

## Record Granularity

| Boundary | Example |
|----------|---------|
| Command complete | Wall placed, extrude confirmed, fillet applied |
| Tool release | Move gizmo released, push/pull complete |
| Explicit commit | Import finished, macro-transaction done |
| **Not** per mousemove | Buffered by adapter until mouseup |
| **Not** per keystroke | Buffered until Enter/blur |

Bulk operations (IFC import, copy floor) are one macro-transaction record with many entity deltas.

---

## Primitive Interaction

```
Adapter completes transaction
  → computes deltas per channel
  → resolves native_refs to NodeIds
  → computes GeometryDescriptors for changed entities
  → canonicalizes geometry buffers, hashes, uploads new blobs
  → submit_record

OOO
  → appends record to log
  → updates timeline head
  → updates identity registry
  → queues async: index, checkpoint eval, memory embed

Client requests pull
  → get_configuration(record_id)
  → load nearest checkpoint, replay to record
  → adapter exports native format using node_map
```

See [Storage](storage.md) for how records stay small, [Geometry Descriptor Spec](geometry-descriptor-spec.md) for intelligence levels, [Protocol](protocol.md) for the API surface, and [schemas/](../schemas/) for machine-readable types.
