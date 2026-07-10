# OOO Documentation

This is the authoritative design documentation for OOO — the first memory operating system for geometric design.

## Reading Order

1. **[Vision](vision.md)** — What OOO is, what problem it solves, and what success looks like.
2. **[Platform Model](platform-model.md)** — OOO (product), Esi (platform), connectors (plugins).
3. **[Customer Segments](customer-segments.md)** — Who buys OOO: CAD, storage OEMs, AI labs, NVIDIA, gaming, enterprise.
4. **[Primitives](primitives.md)** — The atomic units: Record, NodeId, SpatialEntity, and the geometry descriptor.
5. **[Architecture](architecture.md)** — How the layers, stores, and engines compose into a system.
6. **[Storage](storage.md)** — Performance and efficiency: deltas, content-addressing, checkpoints.
7. **[Protocol](protocol.md)** — The public contract for connectors, platforms, and agents.
8. **[Geometry Descriptor Spec](geometry-descriptor-spec.md)** — Canonical buffers, G0–G2 intelligence, change classification.
9. **[Glossary](glossary.md)** — Authoritative terminology reference.
10. **[OOO Laws](ooo-laws.md)** — Canonical rules every host connector must follow (capture, land, history, vault).

## MVP & Rollout

10. **[MVP Rollout](mvp-rollout.md)** — Step-by-step gates: what must pass before moving on.
11. **[MVP 1 Architecture & Discovery](mvp1-architecture-and-discovery.md)** — Plugin vs service; questions for addictive Step 1.
12. **[MVP 1 Sub-Stages](mvp1-sub-stages.md)** — 1A–1F: see history before full land.
13. **[MVP 1E Persist session](mvp1e-rhino-session.md)** — Quit/reopen gate script.
14. **[MVP 1 User Play](mvp1-user-play.md)** — Scene-by-scene from open Rhino to the stance.
14. **[Design Family Model](design-family-model.md)** — Planning: DAG timelines, marriage/merge, DNA, custody, branch-from-branch.
15. **[Pilot Knowledge Ladder](pilot-knowledge-ladder.md)** — L1–L10 what to store; four-first focus for 50-user pilot.
16. **[Pilot Readiness Tests](pilot-readiness-tests.md)** — Gates 0–7 before inviting pilot cohort.
17. **[Mist Collaborator Cases](mist-collaborator-cases.md)** — Echo multi-actor collab: roles, Cases 1–10, Phase 4 joint-test gate.
17b. **[Mist Rhino MVP Scenarios](mist-rhino-mvp-scenarios.md)** — Echo → ORWD → Inum ship order on Rhino.
18. **[Esi Pilot Product](esi-pilot-product.md)** — Version previews, video replay, public profiles, Stripe, analytics.
19. **[Esi Paid Beta Launch](esi-paid-beta-launch.md)** — $20/mo, no free tier, pre-revenue, legal + analytics + build list.

Esi implementation setup: `new/esi/docs/esi-paid-beta-stripe-setup.md`.
17. **[GSD Story](gsd-story.md)** — Application order: Rhino → Grasshopper → Illustrator → InDesign → …

## Implementation

15. **[Implementation Plan](implementation-plan.md)** — Phase 0 modules, milestones, week-1 build order.
16. **[ooo-mesh-v1](binary/ooo-mesh-v1.md)** — Byte-level canonical mesh specification.
17. **[Rhino Adapter](adapters/rhino.md)** — First application (GSD).
18. **[Esi](adapters/esi.md)** — Hosted platform (like GitHub for OOO).

## Architecture Decisions

Recorded in [decisions/](decisions/README.md):

| ADR | Topic | Status |
|-----|-------|--------|
| [001](decisions/001-node-id-ownership.md) | NodeId ownership | Accepted |
| [002](decisions/002-record-granularity.md) | Record granularity | Accepted |
| [003](decisions/003-content-addressed-geometry-pool.md) | Geometry pool | Accepted |
| [004](decisions/004-parametric-relations.md) | Parametric storage | Proposed |
| [005](decisions/005-offline-sync.md) | Offline sync | Proposed |
| [006](decisions/006-concurrent-submit.md) | Concurrent submit | Proposed |
| [007](decisions/007-geometric-intelligence-primitive.md) | Intelligence primitive | Accepted |
| [008](decisions/008-deployment-modes.md) | Deployment modes | Accepted |
| [009](decisions/009-open-vs-licensed-boundary.md) | Open vs licensed | Accepted |

## Schemas, Proto & Examples

| Resource | Path |
|----------|------|
| JSON Schema | [../schemas/](../schemas/README.md) |
| Protobuf / gRPC | [../proto/](../proto/README.md) |
| Example payloads | [../examples/](../examples/) |
| Phase 0 demo script | [../scripts/demo-phase0.sh](../scripts/demo-phase0.sh) |

## Principles

These principles govern every design decision in OOO:

1. **Geometry memory, not file history.** The unit of memory is spatial evolution, not files.
2. **Infrastructure, not application.** OOO provides protocol and storage. Clients provide experience.
3. **Immutable evolution.** History is append-only. Rollback is forward motion that restores a prior state.
4. **Separable channels.** Geometry, material, spatial, and relational changes are independent.
5. **Identity is stable.** Objects keep their identity across time, timelines, and tools.
6. **Intelligence is structured.** OOO understands shape through descriptors, not by embedding LLMs.
7. **Exact when pulled.** Materialized configurations must match what was committed.
8. **Memory accretes.** Intent and decisions can be attached after the fact.

## Quick Reference

See the full [Glossary](glossary.md). Core terms:

| Term | Definition |
|------|------------|
| **Record** | Atomic unit of geometric memory — one design transaction |
| **NodeId** | Stable identity across time, timelines, and tools |
| **SpatialEntity** | Typed scene graph node OOO understands |
| **GeometryDescriptor** | Shape intelligence without loading blobs |
| **Configuration** | Materialized scene graph at a record (derived) |
| **Timeline** | Named lineage of records — a design exploration |
