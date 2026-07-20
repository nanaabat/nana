# ADR-005: Local-First Append with Server Reconciliation

**Status:** Accepted  
**Date:** 2026-06-10  
**Accepted:** 2026-07-20  
**Relates:** Mist S2 / F3 · [offline-sync-acceptance.md](../offline-sync-acceptance.md) · ADR-006

## Context

Desktop CAD applications (Revit, Rhino, Esi) go offline frequently. OOO must support record capture without blocking on network while maintaining a coherent project memory for teams.

## Decision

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

## Locked defaults

- **Solo linked vaults:** sync to Esi/canonical by default after Echo Setup + OooConnect (opt-out later if needed).
- **Offline window:** no hard cutoff in v1; status shows queue age; warn after 7 days unpaid-blob backlog.
- **Blob upload:** reuse existing `pool_has` + retry; tus/chunked protocol deferred.
- **Authority:** multi-user vaults = server/canonical log wins; solo local-only allowed until first successful link.
- **Hosts:** Rhino first; Revit/Illustrator share the same outbox + sync client contracts after Rhino green.
