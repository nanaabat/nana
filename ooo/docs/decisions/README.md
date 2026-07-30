# Architecture Decision Records

Decisions that shape OOO's protocol and implementation. Format follows [ADR](https://adr.github.io/) conventions.

## Status Legend

| Status | Meaning |
|--------|---------|
| **Accepted** | Decided and reflected in docs/schemas |
| **Proposed** | Recommendation ready; awaiting implementation validation |
| **Open** | Under active discussion |

## Index

| ADR | Title | Status |
|-----|-------|--------|
| [001](001-node-id-ownership.md) | OOO owns NodeId; adapters own native_ref | Accepted |
| [002](002-record-granularity.md) | One transaction equals one record | Accepted |
| [003](003-content-addressed-geometry-pool.md) | Content-addressed geometry pool with canonical buffers | Accepted |
| [004](004-parametric-relations.md) | Parametric definitions in scene graph; committed buffers in pool | Proposed |
| [005](005-offline-sync.md) | Local-first append with server reconciliation | Accepted |
| [006](006-concurrent-submit.md) | Optimistic append with fork-on-conflict | Accepted |
| [007](007-geometric-intelligence-primitive.md) | SpatialEntity + GeometryDescriptor as intelligence unit | Accepted |
| [008](008-deployment-modes.md) | Local daemon, self-hosted, embedded library | Accepted |
| [009](009-open-vs-licensed-boundary.md) | Open protocol vs licensed engine | Accepted |
| [010](010-rust-implementation-language.md) | Rust for OOO Core | Accepted |
| [011](011-selectable-engine-profiles.md) | Selectable engine profiles (Chronicle/Jump/Merge pins) | Accepted |
| [012](012-vault-binding-and-esi.md) | Vault bind on connect; Esi wraps OOO | Accepted |
| [013](013-mist-collaboration.md) | Mist collaboration layer (durable before live) | Accepted |
| [014](014-mist-live-session.md) | Mist live session (2 mutators + observe) | Accepted |
| [015](015-mist-canvas-linked-documents.md) | Mist canvas, linked documents, pool-first access | Accepted |
| [016](016-echo-sheet-knife-seal-compare.md) | Echo Sheet, Knife, Seal, Compare (Fork / Zip) | Accepted |
| [017](017-trace-paper-overlay.md) | Trace (trace-paper overlay) host model | Accepted |

Related model docs: [mist-model.md](../mist-model.md) · [mist-use-cases.md](../mist-use-cases.md) · [mist-host-adapter.md](../mist-host-adapter.md) · [echo-sheet-model.md](../echo-sheet-model.md) · [fork-package.md](../fork-package.md) · [trace-model.md](../trace-model.md) · [trace-host-adapter.md](../trace-host-adapter.md)

## Template

New ADRs use the next number: `00N-short-title.md`

```markdown
# ADR-00N: Title

**Status:** Proposed | Accepted | Deprecated
**Date:** YYYY-MM-DD
**Context:** ...
**Decision:** ...
**Consequences:** ...
**Alternatives considered:** ...
```
