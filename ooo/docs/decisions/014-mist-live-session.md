# ADR-014: Mist Live Session (Shared Canvas)

**Status:** Accepted (HTTP + WebSocket fan-out in Core; host apply for spatial + geometry.set)  
**Date:** 2026-07-13  
**Relates:** [ADR-013](013-mist-collaboration.md), [ADR-006](006-concurrent-submit.md), [mist-model.md](../mist-model.md), [mist-host-adapter.md](../mist-host-adapter.md)

## Context

Durable Mist (invite, ACL, branch, commit) is insufficient for the product promise of two designers mutating the same document live while others watch. ADR-006 intentionally rejected OT on 3D BIM and chose fork-on-conflict for **committed** submits. Live co-edit needs a separate ephemeral path that does not discard ADR-006 at checkpoint time.

## Decision

### Session identity

A live session is keyed by `(vault_id, document_id)` plus opaque `session_id`. At most **one open session** per document at a time (V1). A new start ends or rejects if another session is active (owner/maintainer may force-end).

### Seats

| Seat | Count | Capability |
|------|-------|------------|
| Mutator | 0..2 | Apply MistOps that change the shared tip |
| Observer | 0..N | Receive op stream + tip snapshots; no mutate |

Roles that may hold a mutator seat: owner, maintainer, contributor (and only if plan/feature ring allows Live). Reviewer and viewer are observers only.

Seat lease ~30s heartbeat. Dropped mutator seat is held briefly then released; peer may reclaim or demote to observer.

### Transport and auth

Authenticated WebSocket or gRPC stream to hosted Core (or `ooo-mist-live` sidecar) using the same Mist **v2** token. Server rejects mutator join when seats are full (`SEAT_FULL` → observe or waitlist).

### Op model (not OT)

**Op-based CRDT / causal broadcast** over **node-scoped channels** (geometry hash refs, spatial, material, add, delete), with a **server sequencer** for V1 (single region). Ops are tagged `(user_id, client_clock, node_id, channel, seq)`.

Server does **not** apply OT on NURBS/BIM buffers. Geometry bytes live in the content-addressed pool; ops reference hashes.

### Checkpoint → durable

Any mutator (or timer policy) may **checkpoint**:

1. Compact / resolve live tip.
2. Put any new geometry into the pool.
3. Append record(s) on a chosen timeline via normal OOO submit (role rules apply).
4. Session continues unless “checkpoint and end” was requested.

If two mutators checkpoint-conflict on the same timeline tip, **ADR-006** applies (auto-fork). Live session should prefer checkpointing to **personal branches**, then Marriage / Zip to main.

### Observe

Observers subscribe to the op stream plus occasional full tip snapshots. Host adapters render as non-selectable ghost / overlay. Observers may **snapshot-fork** live tip to their own branch without taking a mutator seat.

### Reconnect

Clients resume from last acknowledged seq. If unrecoverable, fall back to last durable head + last checkpoint marker and notify. Offline mutator returns: if session open, resync; if closed, load durable head and offer rejoin.

### Analytics

Never emit full mesh bytes in product analytics. Track join, seat, checkpoint, observe, leave only.

### Explicit non-goals (this ADR)

- More than two mutators
- OT on raw host geometry
- Shipping before Phase 1 Mist ACL spine (ADR-013)
- Replacing Chronicle with live tip as source of truth

## Consequences

**Positive**

- True shared canvas for two people without pretending every keystroke is memory.
- Observers scale without seat cost.
- CAD-agnostic ops keep Core free of Rhino types.

**Negative**

- CRDT + sequencer is new Core surface area and ops schema work.
- UX must teach Commit vs Live clearly.

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Observe-only live (no shared canvas) | User requested shared canvas + observe |
| File locking single writer | Blocks the 2-person canvas |
| Pure P2P CRDT without sequencer (V1) | Harder debugging; defer multi-region later |
| Treating live tip as Chronicle | Breaks append-only / Land determinism |

## Implementation checklist (Phase 3)

- [x] Session create / join / heartbeat / leave API
- [x] Op schema + sequencer storage (in-memory)
- [x] Checkpoint → `submit_record` bridge (Rhino Checkpoint + Core mark)
- [x] Rhino Mist History controls (Start / Join / Poll / Publish / Checkpoint / Leave + presence)
- [x] Feature ring `mist_live` (beta default; gates `session.mist.live_enabled`)
- [x] Host apply remote MistOps spatial.set (observe tint); Desk presence proxy
- [x] geometry.set pool pull into viewport
- [x] WebSocket fan-out (`…/live/{session}/ws`); HTTP poll remains fallback
- [x] Auto-publish MistOps after Rhino capture while live mutator
- [x] Live seat keep-alive heartbeat (~12s) + presence refresh
- [x] material.set pool apply + auto-publish on appearance capture
- [x] Observer snapshot-fork tip to personal branch (O2; Snap / Checkpoint)
- [x] node.add publish + apply (remote creates; geometry.set falls back to add)
- [x] Claim mutator seat when free (O3; History **Claim seat**)
- [x] V7 revoke: Core `POST …/live/eject` + Esi collaborator DELETE hook
- [x] Block Marriage / Zip / Promote while live session open
- [x] GET open live by document (Join without session id); pilot doc id `primary`
- [x] live_enabled gate on Rhino Start/Join; OooMistSelfTest + Rhino test checklist
