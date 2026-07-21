# Glossary

Authoritative definitions for OOO terminology. When docs disagree, this glossary and [Primitives](primitives.md) take precedence.

---

## A

### Actor
Any entity that creates or attaches memory: human user, AI agent, import pipeline, or system process. Recorded in `provenance.actor`.

### Adapter
Plugin that translates between a native CAD format and the OOO protocol. Handles outbound deltas, inbound materialization, canonical geometry, and native_ref mapping. OOO core never imports CAD software.

### AABB
Axis-aligned bounding box. `[min, max]` in meters, world space. Minimum G0 descriptor field.

### Agent
Automated client with scoped API access. Consumes `search` and `assemble_context`; may submit records with agent provenance.

### Append-only
OOO's history model. Records are never edited or deleted. Corrections and rollbacks are new forward records.

---

## C

### Canonical buffer
OOO-spec geometry serialization (`ooo-mesh-v1`, etc.) produced by adapters before content hashing. Ensures stable hashes within a tool session.

### ChangeClass
Classification of what kind of mutation occurred: `MOVED`, `RESIZED`, `DEFORMED`, `MATERIAL_ONLY`, etc. See [Geometry Descriptor Spec](geometry-descriptor-spec.md).

### Change summary
Per-entity classification and metrics delta attached to a record. Enables search and AI context without loading blobs.

### Checkpoint
**Engine:** Internal full Configuration snapshot in the geometry pool (invisible acceleration).

**Mist product:** Durable publish of a live tip to Chronicle. Solo Echo milestones use **Seal**, not Checkpoint.

### Client
Any application that speaks the OOO protocol: connectors, Esi platform services, firm-built tools, or AI agents.

### Compare
Echo product: Looking vs Working. Same sheet: any History moment or Seal vs the Working tip (one viewport + labels). Knifed child: Looking can be the parent tip; the second Rhino window is the other viewport. Looking is read-only. See [ADR-016](decisions/016-echo-sheet-knife-seal-compare.md).

### Connector
Host plugin that bundles a memory UI and host adapter (e.g. **OOO for Rhino**). Talks to OOO Core over the protocol. Not the same as Esi.

### Cognition layer
OOO's Level 3 memory: intent, decisions, comments, reviews, and the knowledge graph linking them to records and entities.

### Configuration
The fully materialized scene graph — all SpatialEntities and Relations — at a specific record. Always **derived** by replaying records, never stored as source of truth.

### Content-addressing
Storage pattern where blob identity is `hash(bytes)`. Guarantees immutability and exact replay. Does not imply geometric equivalence.

---

## D

### Delta
A typed mutation on one channel: geometry, material, spatial, or relation. Records contain deltas, not full state.

### Descriptor
See **GeometryDescriptor**.

---

## E

### Esi
Hosted platform on OOO — accounts, organizations, project hosting, team collaboration. Analogous to GitHub for git. **Not** a CAD plugin.

### EntityKind
Semantic type of a SpatialEntity: `Wall`, `Slab`, `Beam`, `Layer`, `Dimension`, `Mesh`, `Component`, etc. Open enum, adapter-extensible.

---

## F

### Fork
**Product (Echo):** Create a **new vault** (copy), never hollow; foreign forks require license accept and dual credit. See [ADR-016](decisions/016-echo-sheet-knife-seal-compare.md).

**Engine:** Creating a new timeline from an existing record (`create_timeline`). Same-vault explore in a new host window is product **Knife**, not Fork.

---

## G

### GeometricClass
Structural classification: `solid`, `shell`, `surface`, `curve`, `profile`, `mesh-closed`, `mesh-open`, `annotation`, `assembly`, `instance`.

### GeometryDescriptor
Computed shape intelligence: bounds, metrics, topology signature. Lets OOO understand geometry without loading pool blobs.

### Geometry pool
Content-addressed object store for committed shape data. Keys are content hashes; values are canonical geometry buffers.

### GeometryRef
Pointer to a blob in the geometry pool: `{ content_hash, format, byte_length, bounds, precision }`.

---

## I

### Identity registry
Per-project mapping: `native_ref ↔ NodeId`, plus fingerprint candidates. Owned by OOO core.

### Instancing
Relation where multiple SpatialEntities reference one prototype's geometry. Prototype stored once; instances use spatial deltas.

### Intent
Cognition object declaring a design goal. Scopes entities or the whole project. May attach to a record at creation or later.

---

## K

### Knife
Echo product: same vault, cut at a tip/seal, open a **new host window** with geometry from the cut, soft link until **Zip**. Same `project_id`. Distinct from product **Fork** (new vault). See [ADR-016](decisions/016-echo-sheet-knife-seal-compare.md).

---

## L

### Lineage
The causal graph of records connected by predecessors. May branch (fork) and converge (reconciliation).

---

## M

### Macro-transaction
Bulk design act producing one record with many entity deltas: IFC import, copy floor, batch replace.

### Marker
Named human label on a record: "Schematic Design approved". Used for `pull_configuration(at: marker)`. Echo product UI prefers **Seal** for the same idea on a tip.

### Material delta
Record channel for appearance/physical property changes without geometry mutation.

### Memory (OOO sense)
The complete evolution of a project's spatial structure plus attached cognition. Not RAM; not chat logs alone.

### Memory OS
OOO's category: an operating system for geometric design memory — storage, lineage, intelligence, and access beneath client applications.

### Moment
One Echo history row produced by continuous capture (one design transaction). Distinct from **Seal** (optional named milestone on a tip).

---

## N

### Native ref
Adapter-owned string identifying an entity in a specific CAD tool: `revit:UniqueId`, `rhino:guid`, `esi:uuid`. Mapped to NodeId via identity registry.

### NodeId
OOO-owned stable identifier for a design object. Immutable, timeline-invariant, never deleted. Atomic unit of identity.

---

## O

### Organizational memory
Accumulated records and cognition across projects within a firm. OOO's long-term business model endpoint.

---

## P

### ParametricDef (G2)
Structured generative definition (extrusion, graph, parameters). OOO stores it; adapters execute regeneration on pull.

### Pool
See **Geometry pool**.

### Provenance
Who, what tool, and which session produced a record. Distinct from cognition (why).

### Pull
`pull_configuration` — materialize a Configuration at a record and export to native format via adapter. Must be exact.

---

## R

### Reconciliation
Unifying two or more diverged timelines into one configuration. Produces a record with multiple predecessors. May include unresolved conflicts.

### Record
Atomic unit of geometric memory. One immutable, causally linked design transaction. See [Primitives](primitives.md).

### Relation
Directed link between SpatialEntities: `contains`, `instances`, `references`, `constrains`, `annotates`.

### Relation delta
Record channel for hierarchy, instancing, and constraint reference changes.

### Rollback
Forward record that restores a prior configuration via inverse deltas. History is not destroyed.

---

## S

### Scene graph
OOO's internal representation: SpatialEntities as nodes, Relations as edges. Adapters translate native CAD into this form.

### SimHash / fingerprint
Similarity hash for import hints. Not used for identity or pool keys.

### Spatial delta
Record channel for transform and placement changes without geometry or material mutation.

### SpatialEntity
Atomic unit of geometric intelligence. A typed node in the scene graph with descriptor, geometry ref, appearance, and transform.

### Seal
Echo product: first-class named milestone on a tip (`ooo_echo_seals` + Core marker pin). Kinds: manual, crash, nudge, session, review. Does not stop continuous capture. Mist Checkpoint stays separate. See [ADR-016](decisions/016-echo-sheet-knife-seal-compare.md) · [ADR-018](decisions/018-echo-seal-object.md).

### Sheet
Echo product: one CAD file under a vault (e.g. one `.3dm`). Not Trace. See [echo-sheet-model](echo-sheet-model.md).

---

## T

### Timeline
Named lineage of records representing one design exploration. Has a head pointer to the latest record. Engine forking creates a new timeline; Echo **Knife** is the product verb for same-vault explore in a new window.

### TopologySignature
Lightweight shape classification: class, genus, component count, optional fingerprint.

### Trace
Independent **host model / product SKU** (`trace`): trace-paper **pad** (push / flip / dim / carry forward). Solo or any combo. Not a CAD file, not a vault, not Knife. See [trace-model](trace-model.md) · [ADR-017](decisions/017-trace-paper-overlay.md). Do not use “trace” for sheets.

### Trace stack
Ordered **pages** on one Working sheet with a focus index. Pages below focus are dim until Carry forward.

### Transaction
One completed design act bounded by command completion, tool release, or explicit commit. Maps 1:1 to a Record.

---

## V

### Vault
Container of sheets bound to `project_id` / `vault_id` (Esi may say Project). See [ADR-012](decisions/012-vault-binding-and-esi.md).

### Version (colloquial)
Often means a point in design history. In OOO protocol terms, use **Record**, **Marker**, or Echo **Seal**.

---

## Z

### Zip
Echo product: rejoin / marry a knifed (or forked, when allowed) child line into its parent. Rhino **Merge ↑** / Esi Zip propose. Soft link ends; history is folded. See [echo-zip](echo-zip.md).

---

## Acronyms

| Acronym | Meaning |
|---------|---------|
| AABB | Axis-aligned bounding box |
| AEC | Architecture, engineering, construction |
| BIM | Building information modeling |
| CAD | Computer-aided design |
| G0/G1/G2 | Geometry intelligence levels |
| OOO | Memory operating system for geometric design |

---

## Terms OOO Does Not Use (protocol / engine)

Echo **product** UI may say Seal, Knife, Zip, Sheet, Compare (see ADR-016). This table is for protocol docs and Core APIs.

| Avoid (protocol) | Use instead |
|-------|-------------|
| Commit (as every edit) | Record / Moment |
| Branch (alone) | Timeline |
| Merge (alone) | Reconciliation or Echo **Zip** |
| Repository | Project / Vault |
| Blob (ambiguous) | Geometry pool entry / GeometryRef |
| Version (alone) | Record, Marker, or Seal |
| Save | submit_record (transaction) |
| Trace (for a file) | Sheet |
