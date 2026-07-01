# ADR-007: SpatialEntity + GeometryDescriptor as Geometric Intelligence Primitive

**Status:** Accepted  
**Date:** 2026-06-10

## Context

Content-addressing answers "are these bytes identical?" NodeId answers "is this the same object?" Neither answers "what kind of shape change happened?" Without geometric intelligence, OOO is storage with lineage — not a memory OS.

## Decision

The **geometric intelligence primitive** is the `SpatialEntity` with an attached `GeometryDescriptor`:

- **SpatialEntity** — typed node in scene graph (kind, class, channels)
- **GeometryDescriptor** — bounds, metrics, topology signature (G0→G2)

OOO classifies changes (`MOVED`, `RESIZED`, etc.) by comparing descriptors and channels, storing results in `Record.change_summary`.

Intelligence is **structured, not LLM-embedded**. Adapters compute descriptors on submit; OOO indexes and classifies.

Schema slot for descriptor exists from Phase 0; G1 fields filled as adapters mature.

## Consequences

**Positive:**
- Search and AI context without loading meshes
- Smart reconciliation uses channel + descriptor awareness
- Clear separation: identity / storage / intelligence

**Negative:**
- Adapter burden to compute metrics and topology
- Cross-tool descriptor comparison may show noise if tessellation differs

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| LLM-on-upload for understanding | Non-deterministic; not infrastructure |
| Content hash as intelligence | Byte identity ≠ shape semantics |
| OOO computes descriptors from blobs | OOO doesn't own CAD kernels; expensive |

See [Geometry Descriptor Spec](../geometry-descriptor-spec.md).
