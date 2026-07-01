# ADR-003: Content-Addressed Geometry Pool with Canonical Buffers

**Status:** Accepted  
**Date:** 2026-06-10

## Context

Records must stay small. Geometry must be immutable for exact reconstruction. Duplicating full models per record is unusable.

## Decision

- Records store `GeometryRef` (hash + format + metadata), never geometry bytes.
- Geometry pool is **content-addressed**: `sha256(canonical_bytes)` is the key.
- Adapters produce **canonical buffers** (`ooo-mesh-v1`, etc.) before hashing.
- OOO verifies `hash(uploaded_bytes) == declared_hash` on ingest.
- `pool_has` allows skip-upload when blob exists.

Content-addressing is a **storage primitive**. It does not define object identity (NodeId) or shape understanding (GeometryDescriptor).

## Consequences

**Positive:**
- Records are ~2–50 KB regardless of model size
- Immutable blobs guarantee exact pull at any history point
- High dedup for unchanged geometry, instancing, shared timeline prefixes

**Negative:**
- Cross-tool dedup is weak (different tessellation → different hash)
- Adapters must implement canonicalization
- Old blobs accumulate; GC required for unreferenced blobs

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Full snapshot per record | Storage explodes |
| OOO-assigned opaque handles only | No cross-client dedup |
| Hash native CAD bytes directly | Non-deterministic; no stable keys |

See [Storage](../storage.md) and [Geometry Descriptor Spec](../geometry-descriptor-spec.md).
