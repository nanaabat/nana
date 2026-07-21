# Illustrator Adapter

**ToolRef:** `illustrator`  
**Native ref format:** `illustrator:{uuid}` (per path, group, or placed item — TBD in implementation)  
**Phase:** 3 — after Rhino MVP 1 and Grasshopper  
**Part of:** First GSD test cohort (with Rhino + InDesign)

2D spatial memory for diagrams, linework, and analytical drawings.

---

## GSD role

Students export from Rhino — but **diagrams live in Illustrator**. Pin-up story is incomplete without diagram history.

**Stance:**

> *"I can travel through the complete history of my Illustrator document — and land on any moment exactly as it was."*

---

## Entity mapping (draft)

| Illustrator | OOO |
|-------------|-----|
| Path / compound path | `SpatialEntity`, class `curve` or `profile` |
| Layer | `kind: Layer`, relation `contains` |
| Artboard | spatial frame / project scope |
| Fill / stroke | material delta |
| Placed linked file | relation `references` → Rhino export or other asset |

**Geometry:** `ooo-profile-v1` and `ooo-curve-v1` — not heavy meshes.

---

## Project link

Same `project_id` as Rhino model for the studio assignment. Records are tagged `provenance.tool: illustrator`.

Cross-tool relation: diagram annotates Rhino entity (by NodeId) — Phase 3+ cognition.

---

## MVP 1 scope (A0)

- Path create / edit / delete records
- Layer visibility and structure
- Fill/stroke changes (material channel)
- Move / transform (spatial channel)
- History panel in Esi for Illustrator
- Pull → exact document state

**Out of scope v1:** Live link to Rhino file geometry; effect stacks as parametric G2.

**Offline (A3):** CEP panel journals Core-unreachable submits under
`%LOCALAPPDATA%/Ooo/capture-journal-illustrator/` and flushes on Connect / **Retry sync**.

---

## Build after

1. Rhino MVP 1 proven  
2. Grasshopper adapter shipped  

See [GSD Story](../gsd-story.md).
