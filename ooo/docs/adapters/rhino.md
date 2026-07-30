# Rhino Adapter — First Application

**ToolRef:** `rhino`  
**Native ref format:** `rhino:{object-id-guid}`  
**Target:** MVP 1 (A0) → MVP 2 (A2)  
**Platform:** Windows Rhino 7 / 8; macOS Rhino 8 (net8.0 EchoSetup `.command`)

**OOO for Rhino** ships as a **Rhino connector** (plugin). The Rhino adapter inside it is the first bridge between McNeel's object model and OOO Core. Esi is the hosted platform — not this plugin. See [Platform Model](../platform-model.md).

Related: [GSD Story](../gsd-story.md) · [MVP Rollout](../mvp-rollout.md) · [Protocol](../protocol.md)

---

## McNeel permission?

**Not required to build or pilot.** Rhino SDK allows commercial plugins (MIT-style license). GSD alpha = direct install. Public ship = Package Manager or Food4Rhino (standard review, not partnership). See [Rhino Permissions](../rhino-permissions-and-distribution.md).

---

## Why Rhino First

| Reason | Detail |
|--------|--------|
| GSD default | Most studios model in Rhino |
| Stable object IDs | `RhinoDoc.Objects` GUID persists per object |
| Plugin SDK | Mature C# / Python plugin APIs |
| Geometry access | Meshes, NURBS, transforms, layers, materials |
| Grasshopper path | Natural Phase B on same ecosystem |

---

## OOO for Rhino UX (MVP 1)

| Rhino action | OOO behavior |
|--------------|--------------|
| User moves object | On mouse-up: spatial record |
| User changes material/color | Material record |
| User edits geometry (trim, extrude, etc.) | Geometry record + mesh upload |
| User opens **OOO → History** | Timeline of records |
| User clicks history point | Pull configuration → Rhino objects update in place |

Student stays in Rhino. The connector's History panel is the time machine.

---

## Entity Mapping

| Rhino | OOO |
|-------|-----|
| `Guid` (ObjectId) | `native_ref: rhino:{guid}` |
| `ObjectAttributes.Name` | hint for `kind` |
| `GeometryBase` type | `GeometricClass` (mesh, curve, surface, …) |
| `ObjectAttributes.ObjectColor`, material | `appearance` / material delta |
| `GeometryBase.GetBoundingBox()` | `descriptor.bounds` (G0) |
| Layer | `kind` + relation `contains` to layer group node (A2) |
| Block instance | `instances` relation to prototype (A2) |

### NodeId lifecycle

```
1. New Rhino object → guid assigned by Rhino
2. First Esi capture → submit rhino:{guid} → OOO mints node_*
3. Cache guid ↔ node_* in Esi document store
4. Pull history → match node_map to guid → update or create object
```

---

## Transaction Boundaries (Rhino)

| Rhino command | Record when |
|---------------|-------------|
| Move, Rotate, Scale | Command completes |
| Copy | Command completes (new guids → new nodes) |
| Trim, Split, Join | Command completes |
| Extrude, Loft, etc. | Command completes |
| Material/color change | Property panel commit |
| Undo | **Local Rhino undo only** — not an OOO record until next forward action |
| Import .3dm | Macro-transaction (one record) |

Hook: `Rhino.Commands.Command.EndCommand` + transform events with debounce to mouse-up.

---

## MVP 1 Scope (A0)

**In scope:**
- Mesh and brep tessellation → `ooo-mesh-v1`
- Spatial deltas (move/rotate/scale)
- Material/color deltas
- History panel + restore
- Single-user, single timeline

**Out of scope for MVP 1:**
- Blocks/instances (A2)
- Layers as first-class relations (A2)
- Grasshopper (Phase B)
- Multi-user (MVP 4)

---

## Pull / Restore Behavior

```
pull_configuration(at: record_id, target_tool: "rhino")
→ For each SpatialEntity:
    if rhino:{guid} exists in doc → update geometry, transform, attributes
    if not exists → create new object, register guid mapping
    if in doc but not in configuration → delete or hide (adapter policy: hide + flag)
```

**Exactness:** Restored mesh must match committed pool blob. NURBS may be tessellated on capture; restore uses committed tessellation in MVP 1.

---

## native_ref

```
rhino:550e8400-e29b-41d4-a716-446655440000
```

Always the Rhino object `Guid` string. Never reuse for a different object.

---

## Test Script (GSD student)

```
1. Install OOO for Rhino. Open Rhino.
2. Model a studio massing (10–20 objects).
3. Move, scale, change layer colors over 30 minutes.
4. Esi → History → land on an earlier moment.
5. Say the MVP 1 stance out loud. True or false?
```

---

## Phase B — Grasshopper (preview)

- `native_ref: grasshopper:{component-id}` for parametric nodes
- `ParametricDef` for definition graph reference
- Baked geometry → standard `rhino:{guid}` refs
- See [ADR-004](../decisions/004-parametric-relations.md)

---

## Compliance Checklist

### A0 — MVP 1

- [ ] `rhino:{guid}` on every captured object
- [ ] Transaction on command end, not per mousemove
- [ ] Spatial record without mesh re-upload on move-only
- [ ] G0 bounds on geometry entities
- [ ] History restore matches committed state
- [ ] `pool_has` before blob upload

### A1 — MVP 1 hardening

- [ ] Brep/mesh tessellation → ooo-mesh-v1
- [ ] G1 metrics on solids
- [ ] Geometry record on shape edit

### A2 — MVP 2

- [ ] Block instances
- [ ] Layer relations
- [ ] `create_timeline` from Esi UI

---

## Mist (collaboration) - Phase 1+

Mist rides the same vault bind and History panel. Spec: [mist-model.md](../mist-model.md) · [ADR-013](../decisions/013-mist-collaboration.md) · host contract [mist-host-adapter.md](../mist-host-adapter.md).

| Capability | Phase | Rhino surface |
|------------|-------|----------------|
| Connect with Mist **v2** token (vault grants from session) | 1 | Session already carries `core_token` + `mist` + `linked_vaults` (owned + collaborating) |
| Pull / link vault as collaborator | 1 | Open `.3dm` + anchor → Core replays same `vault_id`; late-join uses `linked_vaults` |
| Branch tip list (teammate timelines) | 1 | History dropdown shows tip actor · Peek tip previews without write-switch |
| Promote to main | 1 | Promote to main button (owner/maintainer via Mist grants); Merge ↑ still folds into parent |
| Start Live / Join / Observe | 3-4 | History mist row: Start / Join / Publish tip / Poll (applies spatial ops) / Checkpoint / Leave · Who's here |
| Checkpoint to Chronicle | 4 | Checkpoint button → SpatialBatch record + Core session mark; contributors avoid tl_main |
| Live vs Promote | 4 | Promote blocked while live open (leave or checkpoint first) |

Multi-user simultaneous canvas remains **out of MVP 1**; durable Mist ACL ships first.
