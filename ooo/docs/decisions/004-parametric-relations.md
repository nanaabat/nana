# ADR-004: Parametric Definitions in Scene Graph; Committed Buffers in Pool

**Status:** Proposed  
**Date:** 2026-06-10

## Context

CAD tools represent geometry parametrically (feature trees, Grasshopper graphs, Revit type parameters). OOO must support memory for Fusion-class, Revit-class, and Esi-native parametric workflows without becoming a constraint solver.

## Decision (proposed)

**Dual representation at G2:**

```
SpatialEntity.geometry =
  | { type: "buffer",    ref: GeometryRef }
  | { type: "parametric", def: ParametricDef, committed: GeometryRef }
  | { type: "hybrid",   def: ParametricDef, ref: GeometryRef }
```

Rules:
1. **ParametricDef** lives in the scene graph as structured data (relation/channel delta).
2. **Committed tessellation** always goes to the geometry pool at submit time.
3. **GeometryDescriptor** is computed from committed output, not parametric intent alone.
4. OOO stores parametric defs; OOO does **not** execute them.
5. On pull: adapter receives def + committed buffer; adapter may regen or use buffer per tool capability.
6. Parameter change = geometry channel delta + updated ParametricDef + new committed buffer.

**Dependencies** are `Relation` edges with `type: drives | references | constrains`, not executable graphs.

## Consequences

**Positive:**
- Memory captures both outcome (mesh) and generative intent (params)
- Pull works even if solver unavailable (fallback to committed buffer)
- AI can reason over parameters when present

**Negative:**
- Parametric regen may produce different hashes for "unchanged" parameters
- Adapter complexity increases significantly at G2
- Full feature tree parity with native CAD is a long-term goal, not Phase 0

## Alternatives considered

| Alternative | Rejected because |
|-------------|------------------|
| Pool only (tessellated) | Loses parametric memory; regen drift |
| Parametric only, no pool | Pull requires solver; breaks exact replay |
| OOO embeds solver | Out of scope; OOO is infrastructure |

## Open questions

- Minimum ParametricDef schema for Phase 3 vs full feature tree mirroring
- How Grasshopper graphs serialize into `expression_ref`
- Whether boolean feature history is relation-only or structured ops list
