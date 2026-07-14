# Mist Host Adapter

CAD-agnostic bridge between a host app and Mist / OOO. Core stays free of Rhino, Revit, or Illustrator types.

See [mist-model.md](mist-model.md) · [ADR-013](decisions/013-mist-collaboration.md) · [ADR-014](decisions/014-mist-live-session.md).

---

## Responsibility split

| Layer | Does |
|-------|------|
| **OOO Connector** | Vault bind, submit_record, pull_configuration / Land, branch list |
| **Mist Live Client** | Session join, heartbeat, send/receive MistOps, checkpoint request |
| **Mist Host Adapter** | Translate host deltas ↔ MistOps; apply remote ops; mutator vs observe UI |

---

## Interface (normative sketch)

```
MistHostAdapter {
  hostKind: "rhino" | "revit" | "illustrator" | "desk" | "other"
  documentId: string          // stable within vault
  vaultId: string

  // Local → protocol
  onLocalEdit(delta: HostDelta) -> MistOp[]

  // Protocol → local
  applyRemoteOps(ops: MistOp[]) -> HostTransaction
  applyTipSnapshot(snapshot: TipSnapshot) -> void

  // Modes
  setMutatorMode(enabled: bool) -> void
  setObserveOverlay(enabled: bool) -> void

  // Durable
  captureCheckpoint() -> {
    geometry_puts: GeometryPut[]
    record_payload: RecordPayload
    preferred_timeline_id: string
  }
}
```

Hosts may map this to their native plugin language (C# for Rhino, etc.). The sketch is the contract, not a published crate yet.

---

## MistOp (V1 channels)

Ops are host-neutral. Geometry bytes are pool hashes, not embedded mesh.

| Channel | Payload idea |
|---------|----------------|
| `node.add` | NodeId + content hash + matrix |
| `node.delete` | NodeId |
| `geometry.set` | NodeId + content hash |
| `spatial.set` | NodeId + transform / bounds |
| `material.set` | NodeId + material pool ref |
| `link.bind` / `link.unbind` | Shell ↔ part document (ADR-015) |
| `selection` / `cursor` | Presence only (optional) |

Server sequences ops; clients acknowledge seq for reconnect ([ADR-014](decisions/014-mist-live-session.md)).

**Pool-first:** teammate branch Land and canvas realize both call `PoolGet` by hash. No second mesh archive in the host adapter.

---

## Rhino (first adapter)

- Reuse vault anchor + existing OOO for Rhino capture / Land.
- Mutator mode: document events → MistOps; remote ops applied in a undo-friendly transaction.
- Observe mode: ghost layer / display conduit for remote tip; non-selectable by default.
- Checkpoint: serialize tip via existing record path; prefer personal branch for contributors.
- Panel: teammates, branches, Start Live / Join / Observe, Checkpoint, Leave.
- **Live apply:** `spatial.set` (matrix), `geometry.set` (pool `content_hash` → replace geo), `node.delete` (hide).
- **Transport:** WebSocket `…/live/{session}/ws?since=` with Authorization bearer; History **Live poll** remains HTTP fallback.
- **Auto-publish:** after each successful capture batch while mutator, push spatial / geometry / delete MistOps (hashes only, no mesh in analytics).
- **Keep-alive:** while live, client heartbeats seat lease (~12s) so mutators do not drop after 30s idle.
- **material.set:** pool `.rmtl` hash apply; appearance capture auto-publishes while live.
- **Observer snapshot-fork (O2):** Snap / Checkpoint writes live tip poses to a personal branch without taking a mutator seat.
- **node.add:** mutator auto-publish on create; peers realize via pool pull when the node is missing locally.
- **Claim seat (O3):** observer upgrades to mutator when a seat frees (`join` seat=mutator).
- **Revoke eject (V7):** owner delete collaborator → Core drops that user's live seats.
- **Marriage / Zip:** blocked while live is open (same rule as Promote).

## Desk / without CAD

- Render tip from geometry pool refs (mesh preview) when viewport exists.
- **Presence observe (Phase 4):** `GET /api/projects/{id}/mist/presence` proxies Core peers (no mesh bytes).
- May observe any live session via Core ops poll when a mutator-capable client is unavailable for canvas apply.
- Promote main and Chronicle scrub stay on Esi web even when no host is open.

## Future hosts

Revit, Illustrator, InDesign: implement adapter only. Do not special-case Core. Multi-host live (L8) is Phase 4.

---

## Testing

Adapter conformance (later):

1. Round-trip: local edit → MistOp → applyRemoteOps equals local result on clean doc.
2. Observe does not mutate host document objects.
3. Checkpoint produces Land-able records on Core.
4. Role gates: viewer cannot enter mutator mode.
