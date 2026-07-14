# ADR-015: Mist Canvas, Linked Documents, Pool-First Access

**Status:** Accepted  
**Date:** 2026-07-14  
**Relates:** [ADR-003](003-content-addressed-geometry-pool.md), [ADR-006](006-concurrent-submit.md), [ADR-012](012-vault-binding-and-esi.md), [ADR-013](013-mist-collaboration.md), [ADR-014](014-mist-live-session.md), [mist-model.md](../mist-model.md)

## Context

Product Mist must feel like **one shared vault canvas** across PCs (not a ritual "Live mode"). Teams also need Rhino-style **linked parts** so a shell file stays light (Building 1 authored elsewhere, appears in the main composition).

Requirements locked with product:

1. Teammates see each others' work (canvas tip while connected; **up-to-date branch tip** when opening their branch).
2. If that branch has Echo memory, any granted user can **scrub history** (Land) on that timeline.
3. Hosts must **not** keep a second heavy local mesh store for collaboration. Geometry stays in the **content-addressed pool**; clients pull bytes only when realizing a tip or Land moment.
4. Promoting / marrying to **main** must eventually refresh every connected teammate machine.

Local Rhino Worksession / linked files solve weight on one disk. They do not sync across PCs. Mist owns composition + tip + pool access.

## Decision

### Product language vs eng language

| Product | Eng (code / ADR) |
|---------|------------------|
| Canvas | Ephemeral shared tip (`canvas_id` / live session from ADR-014) |
| Editing / Following | Mutator / observer seats (max 2 editors) |
| Linked part | Document in vault graph + composition link |
| Shell | Composition root document |
| Checkpoint / Sync | Durable commit into Chronicle |

UI must not teach a separate "Live product." Canvas sync is ambient while connected.

### Two access paths to teammate work (both pool-first)

```mermaid
flowchart LR
  subgraph ephemeral [Ephemeral]
    tip["Canvas tip MistOps"]
  end
  subgraph durable [Durable Echo]
    branch["Branch tip records"]
    hist["Older records on that timeline"]
  end
  pool["Geometry pool content_hash"]
  host["Host viewport"]

  tip -->|"hashes only"| pool
  branch -->|"config refs hashes"| pool
  hist -->|"Land at record"| pool
  pool -->|"fetch on realize"| host
  tip -->|"apply ops"| host
  branch -->|"Land head"| host
```

1. **Canvas path:** MistOps (`spatial.set`, `geometry.set`, `node.add`, …) carry **hashes and transforms**, never mesh payloads. Host applies by `PoolGet` when needed.
2. **Branch path:** Open / peek teammate timeline → `pull_configuration` at tip or scrub record → Land rebuilds from pool refs (same as solo Echo). Branch tip must stay current via their commits/checkpoints.

No second geometry store in the plugin for collab. Local Rhino doc may cache what is currently displayed; that is host display cache, not Mist source of truth.

### Linked documents (composition)

Vault holds many **documents**. A **composition** names a shell plus ordered links:

| Field | Meaning |
|-------|---------|
| `shell_document_id` | Root view (lightweight by convention) |
| `links[]` | `{ part_document_id, transform?, visible?, label? }` |

Durable `link.bind` / `link.unbind` (or composition records) live on the shell chronicle. Canvas node ids for linked parts are namespaced: `doc:{part_document_id}:{node_id}` so tips do not collide.

**Seat policy (V1):** still **max 2 editors per composition canvas** (ADR-014). Stronger "one editor per part" is a later ring; namespace already allows part-scoped focus presence.

Rhino may optionally mirror links with Worksession/linked files for disk ergonomics; Mist graph + pool remain authoritative across PCs.

### Main / lead refresh (Marriage, Promote)

When main advances (owner/maintainer promote or marriage onto `tl_main`):

1. Durable tip on Core is the source of truth (unchanged).
2. Emit a lightweight **vault tip signal** (presence tip patch and/or canvas `composition.refresh` / checkpoint marker): `{ timeline_id: tl_main, head_record_id }` **no meshes**.
3. Connected hosts: soft-refresh (Land head on main, or Land linked part tips) when idle / on next reopen.
4. Offline hosts: next OooConnect / pull sees new main head; pool fetch fills geometry on demand.

Conflict law for concurrent **commits** remains ADR-006. Canvas tip never replaces main.

### Explicit non-goals

- Shipping full `.3dm` copies as the collab medium
- Embedding mesh bytes in MistOps or analytics
- Replacing Chronicle Land with canvas-only memory
- More than two concurrent editors in V1

## Consequences

**Positive**

- Heavy geometry lives once in the pool; any teammate with vault grant can realize tip or history.
- Branch peek + scrub reuse Echo; canvas reuse MistOps.
- Linked parts mirror Rhino weight-management without losing remote collab.

**Negative**

- Composition graph and tip fan-out are new surfaces.
- First Land of a dense tip can spike pool downloads (mitigate: progressive realize, LOD later).

## Implementation checklist

- [x] Update mist-model glossary: canvas, shell, linked part, pool-first access
- [x] Product UI rename away from ritual Live (canvas / edit / follow)
- [x] Durable composition + link.bind schema (in-memory composition + MistOp)
- [x] Namespaced MistOps for linked parts
- [x] Main tip signal → host soft refresh
- [ ] Rhino: rich part Land / display instances beyond tip apply (iterate from testing)

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Sync whole `.3dm` between PCs | Heavy, fights Echo memory model |
| Local Worksession only | No remote teammate tip |
| One editor per part only (V1) | Over-constrains two-person canvas; defer as ring |
| Embed meshes in ops | Breaks ADR-003 and analytics hard rule |
