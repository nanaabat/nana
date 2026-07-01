# ADR-002: One Transaction Equals One Record

**Status:** Accepted  
**Date:** 2026-06-10

## Context

Record granularity defines timeline resolution. Too coarse (per save session) loses the evolution story. Too fine (per mousemove) creates noise, storage bloat, and adapter complexity.

## Decision

**One completed design transaction = one Record.**

Transaction boundaries:
- Command completion (wall placed, extrude confirmed)
- Tool release (move gizmo released, push/pull complete)
- Explicit commit (import finished)

Adapters **buffer** intermediate events. Raw mousemove and keystroke streams are never sent to OOO.

Bulk operations use `transaction.kind: "macro"` — one record, many entity deltas.

## Consequences

**Positive:**
- Timeline reflects semantic design acts, not input noise
- ~100–300 records/day per active user — tractable storage
- Each record is a natural attachment point for intent and decisions
- Change reports are human-readable

**Negative:**
- Adapters must implement transaction boundary detection per CAD tool
- Undo within an in-progress transaction is client-local until commit

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Per save session | Loses in-session evolution; contradicts "living memory" |
| Per parameter tick | Thousands of records/day; mostly noise |
| Per frame (real-time) | Collaboration sync model, not memory model |
