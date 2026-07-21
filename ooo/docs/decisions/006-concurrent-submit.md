# ADR-006: Optimistic Append with Fork-on-Conflict

**Status:** Accepted  
**Date:** 2026-06-10  
**Accepted:** 2026-07-20  
**Relates:** Mist B6 / F2 · [offline-sync-acceptance.md](../offline-sync-acceptance.md) · ADR-005

## Context

Two designers on the same timeline may submit records before either receives the other's update. OOO must not lose work or silently overwrite geometry memory.

## Decision

**Optimistic concurrency on timeline head with automatic fork on conflict.**

### Normal case (no conflict)

```
Timeline head = R10
Designer A submits R11 (predecessors: [R10]) → accepted, head = R11
```

### Concurrent case

```
Timeline head = R10
Designer A submits R11 (predecessors: [R10]) → accepted
Designer B submits R12 (predecessors: [R10]) → CONCURRENT_SUBMIT
```

OOO response to B:

```
{
  error: "CONCURRENT_SUBMIT",
  accepted_alternative: {
    action: "auto_fork",
    new_timeline: "B-concurrent-<timestamp>",
    record_id: R12,           // record preserved on fork
    forked_from: R10
  },
  reconciliation_hint: {
    base: R10,
    ours: R11,
    theirs: R12
  }
}
```

Designer B's work is **never discarded**. It lands on a auto-forked timeline. Client prompts reconcile or continue on fork.

### Same-node conflict on intentional reconcile

When merging timelines, per-node per-channel conflicts produce a reconciliation record with `ConflictSet` — unresolved conflicts are valid until a resolution record.

### Conflict matrix on reconcile

| Ours | Theirs | Result |
|------|--------|--------|
| geometry | geometry (same node) | CONFLICT |
| spatial | spatial (same node) | CONFLICT |
| material | material (same node) | CONFLICT |
| spatial | material | auto-unify |
| geometry | spatial | auto-unify |
| add node | unchanged | take addition |

## Consequences

**Positive:**
- No locks required for collaboration
- No silent overwrites
- Aligns with timeline/reconciliation model

**Negative:**
- Auto-forks multiply timelines; clients need reconcile UX
- High-concurrency teams may fork frequently without coordination

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| File locking (PDM style) | Blocks parallel exploration; not memory-native |
| Last-write-wins | Destroys geometric memory |
| Merge on every concurrent submit | Expensive; user didn't request merge |
| Operational transform on geometry | No known correct OT for 3D BIM |

## Client responsibilities

- Show concurrent submit notification
- Offer: reconcile now / continue on fork / cherry-pick
- Esi may implement presence on timeline head to reduce fork rate (UX, not protocol requirement)

## Open questions

- Auto-reconcile when changes touch disjoint node sets on same timeline (optimization)
- Rate limiting auto-forks per actor
- Agent submit concurrency policy
