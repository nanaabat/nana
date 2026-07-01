# ADR-005: Local-First Append with Server Reconciliation

**Status:** Proposed  
**Date:** 2026-06-10

## Context

Desktop CAD applications (Revit, Rhino, Esi) go offline frequently. OOO must support record capture without blocking on network while maintaining a coherent project memory for teams.

## Decision (proposed)

**Local-first append, server-authoritative merge.**

### Client-side (adapter + local OOO cache)

```
Local record log     — append records offline
Local geometry pool  — store blobs offline
Local identity registry cache
Sync cursor          — last acknowledged server record per timeline
```

### Sync protocol

```
1. Client pushes records since sync_cursor (records + missing blobs)
2. Server validates hashes, appends to canonical log, returns ack + assigned NodeIds
3. Client pulls records from other actors since cursor
4. Client replays remote records into local cache
5. On conflict: see ADR-006
```

### Rules

- Records created offline receive **temporary local IDs**; server remaps on ack.
- `native_ref` is stable locally; `NodeId` may be server-assigned on first sync.
- Geometry blobs upload in background; record may be `pending_blobs` until verified.
- Pull from local cache when offline; pull from server when online (local cache kept warm).

### Authority

- **Server record log is canonical** for multi-user projects.
- Single-user projects may operate local-only with optional sync (Esi solo mode).

## Consequences

**Positive:**
- Designers never blocked by network for capture
- Content-addressed blobs dedup on sync (`pool_has` on server)
- Same protocol works for cloud-only and desktop-first clients

**Negative:**
- Remapping temporary IDs adds adapter complexity
- Long offline periods create large sync batches
- Conflict resolution required on reconnect (ADR-006)

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Server-authoritative only | Desktop CAD UX breaks offline |
| CRDT on geometry | Geometric conflicts are not composable like text |
| Peer-to-peer only | Firm audit and org memory require central canonical log |

## Open questions

- Maximum offline window before forced checkpoint sync
- Whether solo projects sync to cloud by default or opt-in
- Blob upload resumability (tus/chunked protocol)
