# Pilot Knowledge Ladder — What to Store (10 Years)

Reference for the 50-person pilot and long-term OOO memory.  
**Pilot focus:** Levels 1–4 only. Levels 5–10 are documented intent, not pilot commitments.

Related: [Pilot Readiness Tests](pilot-readiness-tests.md) · [Storage](storage.md) · [Architecture](architecture.md)

---

## The question

> *What knowledge about creation will be valuable 10 years from now?*

Most CAD systems only store final geometry. That is the **least** valuable layer.

---

## Ten levels

| L | Name | Store | Questions answered | OOO mapping |
|---|------|-------|-------------------|-------------|
| **1** | **Geometry** | Points, curves, surfaces, meshes, solids, layers, materials | What exists? | Geometry pool + `SpatialEntity` |
| **2** | **States** | Snapshots through time (v1, v2, v3…) | What did it look like? Who/when? | Records + timelines + `pull_configuration` + Land |
| **3** | **Events** | What happened between states (extrude, move, delete, recolor) | What actions created this? What sequence? | Record deltas + `change_summary` + command labels |
| **4** | **Decisions** | Why moved, why rejected, who decided | Why did it change? | `record.memory` (intent, tags) — thin capture in pilot |
| **5** | **Relationships** | Dependencies (column → beam → grid) | What breaks if I move this? | `Relation` in Configuration — metadata only in pilot |
| **6** | **Provenance** | Origin, copy-from, author lineage | Where did this come from? | `provenance`, branches, marriage, stable `node_id` |
| **7** | **Performance** | Energy, cost, carbon per version | Which version performed best? | **Not in pilot** — external markers later |
| **8** | **Collaboration** | Comments, reviews, approvals | Who approved / rejected? | **Not in pilot** — Esi UX later |
| **9** | **Construction reality** | As-built, scans, deviations | What was actually built? | **Post-pilot** |
| **10** | **Intelligence** | Patterns across projects | How do firms evolve designs? | Memory index — after clean L1–4 corpus |

---

## Pilot scope (four things first)

From scratch, ship and test only:

1. **Geometry** — content-addressed pool; deltas, not full-model copies per moment  
2. **States** — append-only chronicle; branches; exact Land  
3. **Events** — command + channel + sequence on every record  
4. **Decisions** — optional `memory` on branch fork, merge, and named markers  

**Do not** promise L5–L10 in the 50-user pilot.

---

## Pilot data contract (summary)

**We store:**

- Geometry refs + spatial/material deltas  
- Full state history (records, timelines, branches)  
- Events (labels, channels, change_summary, provenance)  
- Optional decisions (text + tags on key moments)  

**We do not store in pilot analytics:**

- Mesh bytes in third-party tools  
- Full record JSON in marketing analytics  
- Cross-org ML or performance simulation results (unless user attaches a marker)

---

## One event in the log (mental model)

```
EVENT (Record)              STATE (on pull)           GEOMETRY (pool, once)
────────────────            ───────────────           ────────────────────
"Move (2 objects)"    →     Configuration@rec_847  →  sha256:abc… (deduped)
actor, tool, timestamp      entities + transforms
deltas: spatial, material     replay from genesis
timeline: tl_main | branch
```

Ten years from now, the valuable row is the **event + optional decision**, with state reconstructable and geometry referenced — not a frozen file per day.
