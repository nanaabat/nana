# Protocol

The OOO protocol is the public contract between OOO Core and its clients — connectors, platforms, firm tools, and AI agents. OOO defines what to send and what to expect. Hosts define how users interact.

---

## Actors

| Actor | Role | Examples |
|-------|------|----------|
| **Connector** | Host plugin or pipeline: adapter + in-app memory UI; protocol client | OOO for Rhino, OOO for Unreal, firm internal toolbar |
| **Adapter** | Host-specific capture/restore inside a connector | RhinoCommon, USD, Illustrator DOM |
| **Platform** | Auth, tenancy, project hosting, sync — wraps OOO Core | Esi, OneDrive-backed OOO, enterprise portal |
| **Agent** | Automated consumer of `search` and `assemble_context`; may submit with agent provenance | OpenAI, Anthropic, firm Copilot |
| **OOO Core** | Memory engine: record log, pool, replay, intelligence | Local daemon, self-hosted, or embedded library |

**Esi is a platform, not a connector.** **OpenAI and Anthropic are agents, not replacements for OOO.** Connectors capture spatial evolution; agents reason over assembled memory.

---

## Scope Hierarchy

```
Organization
  └── Project
        ├── Timelines[]
        ├── Markers{}
        ├── Identity Registry
        └── Permissions
```

All protocol operations are scoped to a project unless noted otherwise.

## HTTP wire (first-party now, public later)

JSON REST under `/v1` is the shipping contract. gRPC is not required for this surface.

| Rule | Behavior |
|------|----------|
| Version | `X-Ooo-Api-Version: 0.1.0` on every response |
| Correlation | Echo `X-Request-Id` (client may send one; otherwise Core mints a ULID) |
| Errors | `{ "error": "...", "code": "PROJECT_NOT_FOUND" }` plus HTTP status. Codes stay stable. |
| Auth | Hosted Core: `Authorization: Bearer` (v1/v2). Missing/invalid → `401` `UNAUTHORIZED`. Vault ACL on reads and writes when v2 claims are present. |
| Idempotency | `record.id` is the write key. Repeat `POST .../records` returns `200` + `idempotent: true` without appending. Optional `Idempotency-Key` must equal `record.id`. Repeat `POST /v1/projects` with the same `project_id` returns `200`. |
| Rate limit | Hosted only (`OOO_CORE_AUTH_SECRET` set): mutate `429` `RATE_LIMITED` + `Retry-After`. Default 600/min/user. `OOO_RATE_LIMIT_MUTATE_PER_MINUTE=0` disables. Local Core (no secret) is unlimited so modeling is not stalled. |

This is not a public developer API. It is the engine contract future public clients will reuse.

---

## Write Operations

### submit_record

Append a new record to a timeline.

```
submit_record {
  project_id:       ProjectId
  timeline_id:      TimelineId
  predecessors:     RecordId[]         // default: [timeline.head]

  transaction: {
    kind:           "atomic" | "macro"
    label?:         string
  }

  deltas: {
    geometry?:      GeometryDelta
    material?:      MaterialDelta
    spatial?:       SpatialDelta
    relation?:      RelationDelta
  }

  entities: [{
    node_id?:       NodeId             // if already resolved
    native_ref:     string             // always required
    kind:           EntityKind
    class:          GeometricClass
    descriptor?:    GeometryDescriptor
    fingerprint?:   Hash               // first-time registration hint
  }]

  geometry_blobs?: [{
    content_hash:   Hash
    format:         string
    bytes:          bytes              // omitted if pool already has hash
    precision:      float
  }]

  memory?: {
    intent?:        Intent
    decisions?:     Decision[]
    comments?:      Comment[]
  }

  provenance: {
    actor:          ActorRef
    tool:           ToolRef
    session?:       SessionRef
  }
}
```

**Response:**

```
{
  record_id:        RecordId
  assigned_nodes:   { native_ref → NodeId }    // newly minted
  timeline_head:    RecordId
  pending_blobs?:   Hash[]                     // awaiting upload verification
}
```

### attach_memory

Bind cognition to an existing record retroactively.

```
attach_memory {
  project_id:       ProjectId
  record_id:        RecordId
  intent?:          Intent
  decisions?:       Decision[]
  comments?:        Comment[]
  reviews?:         Review[]
}
```

### create_timeline

Fork a new timeline from any record.

```
create_timeline {
  project_id:       ProjectId
  name:             string
  forked_from:      RecordId
}
```

### reconcile

Unify two or more timeline heads.

```
reconcile {
  project_id:       ProjectId
  target_timeline:  TimelineId
  sources:          { timeline_id, head_record_id }[]
  resolutions?:     ConflictResolution[]    // pre-provided if client resolved
}
```

**Response:**

```
{
  record_id:        RecordId
  conflicts:        Conflict[]              // empty if clean merge
  configuration_preview?: ConfigurationRef
}
```

### create_marker

Name a record for human reference.

```
create_marker {
  project_id:       ProjectId
  record_id:        RecordId
  name:             string                  // e.g. "Schematic Design approved"
  description?:     string
}
```

### rollback

Restore a prior configuration by appending a forward record.

```
rollback {
  project_id:       ProjectId
  timeline_id:      TimelineId
  target:           RecordId | MarkerRef
  intent?:          string
}
```

---

## Read Operations

### get_configuration

Materialize the scene graph at any point. Does not export to native format.

```
get_configuration {
  project_id:       ProjectId
  at:               RecordId | MarkerRef | { timeline: TimelineId, head: true }
}
```

**Response:**

```
{
  configuration:    Configuration
  record_id:        RecordId               // actual materialization point
  checkpoint_used:  RecordId
  records_replayed: int
}
```

### pull_configuration

Materialize and prepare for native export.

```
pull_configuration {
  project_id:       ProjectId
  at:               RecordId | MarkerRef | { timeline: TimelineId, head: true }
  target_tool:      ToolRef                // "esi" | "revit" | "rhino" | ...
  format?:          string                 // native format hint
}
```

**Response:**

```
{
  configuration:    Configuration
  node_map:         { NodeId → native_ref }    // for target_tool
  geometry_handles: { GeometryRef → pool_uri }
  record_id:        RecordId
}
```

The adapter uses `node_map` to update-in-place or create native entities. This is the **exact reconstruction** path.

### get_diff

Compare two points in lineage.

```
get_diff {
  project_id:   ProjectId
  from:         RecordId | MarkerRef
  to:           RecordId | MarkerRef
  channels?:    ["geometry", "material", "spatial", "relation"]
}
```

**Response:**

```
{
  changes: [{
    node_id:      NodeId
    kind:         EntityKind
    class:        ChangeClass
    channels:     { geometry?, material?, spatial?, relation? }
    metrics_delta?: { volume?, area?, length? }
  }]
}
```

### get_lineage

Traverse the record DAG.

```
get_lineage {
  project_id:   ProjectId
  record_id:    RecordId
  direction:    "ancestors" | "descendants" | "full_dag"
  depth?:       int
}
```

### get_memory

Retrieve cognition objects.

```
get_memory {
  project_id:   ProjectId
  scope:        { record_id? | node_id? | marker? | timeline? }
}
```

### search

Query across indices without materializing geometry.

```
search {
  project_id:   ProjectId
  query:        string
  filters?: {
    kind?:        EntityKind[]
    change_class?: ChangeClass[]
    actor?:       ActorRef
    timeline?:    TimelineId
    time_range?:  { from, to }
  }
  limit?:       int
}
```

### assemble_context

AI interface. Structured memory package for agent consumption.

```
assemble_context {
  project_id:   ProjectId
  query:        string
  scope?: {
    timeline?:    TimelineId
    markers?:     [MarkerRef]
    time_range?:  { from, to }
    node_ids?:    NodeId[]
  }
  depth:        "summary" | "detailed" | "full_chain"
}
```

**Response:**

```
{
  records:          [{ record, change_summary, deltas }]
  decisions:        [Decision]
  intents:          [Intent]
  configurations:   { before: Summary, after: Summary }    // if scope has range
  timelines:        [{ timeline, fork_point, relation }]
  provenance:       [{ actor, tool, timestamp }]
}
```

OOO assembles context. The agent reasons.

---

## Identity Operations

### resolve_node

```
resolve_node {
  project_id:   ProjectId
  native_ref:   string
}
→ { node_id: NodeId } | { not_found: true }
```

### register_nodes

Bulk registration on import.

```
register_nodes {
  project_id:   ProjectId
  entities:     [{ native_ref, kind, class, fingerprint? }]
}
→ { mappings: { native_ref → NodeId } }
```

### pool_has

Check if geometry blob exists before uploading.

```
pool_has {
  project_id:   ProjectId
  content_hash: Hash
}
→ { exists: bool, uri?: string }
```

---

## Permissions

| Role | Capabilities |
|------|-------------|
| **Owner** | Full project control, delete project, manage permissions |
| **Contributor** | submit_record, attach_memory, create_timeline, reconcile |
| **Reviewer** | attach_memory (reviews), read all |
| **Viewer** | Read, search, pull |
| **Agent** | Scoped: read + search + assemble_context; optionally submit_record |

---

## Adapter Contract

Adapters must:

| Requirement | Detail |
|-------------|--------|
| **Submit deltas, not models** | Only changed channels per transaction |
| **Always send native_ref** | On every entity in every submit |
| **Canonicalize before hash** | Per OOO geometry buffer spec |
| **Verify pool before upload** | Call `pool_has` to skip existing blobs |
| **Buffer transaction noise** | One record per completed act |
| **Compute descriptors** | GeometryDescriptor at G0 minimum (bounds); G1 when able |
| **Materialize faithfully** | pull → native export must match committed configuration |
| **Declare precision** | Quantization grid used for canonical bytes |

Adapters must not:

- Send full model snapshots on every submit
- Send raw event streams (mousemove, keystroke)
- Assign NodeIds without OOO registry (except via `register_nodes` response)
- Assume cross-tool byte-identical geometry will dedup

---

## Error Model

| Code | Meaning |
|------|---------|
| `NODE_NOT_FOUND` | native_ref not in registry and no fingerprint match |
| `TIMELINE_CONFLICT` | Concurrent submit on same timeline head |
| `BLOB_HASH_MISMATCH` | Uploaded bytes do not match declared hash |
| `BLOB_PENDING` | Configuration materialization requested before blobs verified |
| `RECONCILE_CONFLICT` | Reconciliation produced unresolved conflicts (not an error — returned in response) |
| `PERMISSION_DENIED` | Actor lacks required role |

Concurrent submit on the same timeline produces a fork or requires rebase — decision pending (open design item).

---

## Versioning

```
OOO-Protocol: 1.0.0-mvp
```

Protocol version is negotiated on connection. OOO maintains backward compatibility within major versions.

### v1 MVP subset (Step 0 + MVP 1)

Ship and freeze this surface before expanding:

| In v1 MVP | Deferred |
|-----------|----------|
| `submit_record` | `reconcile_timelines` |
| `pull_configuration`, `get_configuration` | Full multi-tenant org APIs |
| `get_record`, `list_records` | `assemble_context` (Step 5) |
| `register_nodes`, `pool_has`, blob upload | Relation deltas (ADR-004) |
| Geometry, spatial, material deltas | Fork / concurrent submit (ADR-006) |
| Single timeline per project | Sync push/pull (ADR-005) |

OEMs (NVIDIA, Dropbox, Xbox) and AI labs (OpenAI, Anthropic) can plan integrations against v1 MVP; gaming and Omniverse connectors ship after MVP 1F.

JSON Schema definitions: [schemas/](../schemas/README.md)  
Example payloads: [examples/](../examples/)

---

## Related Documents

- [Primitives](primitives.md) — definitions of Record, NodeId, SpatialEntity, GeometryRef
- [Storage](storage.md) — how records stay small, pool semantics, checkpoints
- [Architecture](architecture.md) — system layers and build phases
