# ADR-001: OOO Owns NodeId; Adapters Own native_ref

**Status:** Accepted  
**Date:** 2026-06-10

## Context

When a wall is edited in Esi, pulled into Rhino, and merged from two timelines, OOO must know it is the same wall. Identity assignment could live in the adapter (client-authoritative) or in OOO (server-authoritative).

Cross-tool collaboration breaks if each adapter mints independent IDs. Round-trip fidelity breaks if OOO reassigns IDs without native mapping.

## Decision

**Hybrid model:**

- OOO mints and owns canonical `NodeId` — immutable, timeline-invariant, never deleted.
- Adapters own `native_ref` strings per tool (`revit:…`, `rhino:…`, `esi:…`).
- OOO maintains an **identity registry** per project: `native_ref → NodeId`.
- On submit: adapter sends `native_ref`; OOO resolves or mints.
- On pull: OOO returns `node_map: NodeId → native_ref` for target tool.

Removed entities are marked `removed` in deltas; NodeIds remain in the registry.

Split, join, and copy are expressed as relation deltas — not ID reassignment.

## Consequences

**Positive:**
- Single source of truth for identity across tools and timelines
- Reconciliation compares same NodeId across channels
- Memory attachments scope correctly across forks

**Negative:**
- Requires identity registry service per project
- First import of legacy models needs bulk registration pass
- Adapters must always send `native_ref`

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Adapter-authoritative NodeId | Cross-tool merge identity alignment fails |
| OOO-only IDs, no native_ref | Pull cannot update-in-place in native CAD |
| Content hash as identity | Same object can have many hashes over time |
