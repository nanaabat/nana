# GSD Story — Applications & Rollout

How OOO and Esi meet GSD students where they already work.

**First test cohort:** students whose studio workflow runs through **Rhino, Illustrator, and InDesign** — 3D model, diagrams, pin-up boards.  
**Build order:** **Rhino first** → **Grasshopper next** → **Illustrator & InDesign** → then Revit, AutoCAD, and the rest.

---

## The Product Split

| Piece | What it is | What the student sees |
|-------|------------|------------------------|
| **Rhino / Illustrator / InDesign** | Where they already work | Same apps as today |
| **OOO Connectors** | Plugins (OOO for Rhino, …) | History, travel, options, why — inside each app |
| **OOO Core** | Memory engine — **what we sell** | Invisible. Deterministic replay. |
| **Esi** | Platform (like GitHub) | Sign-in, projects, org memory — optional for MVP 1 alpha |

---

## First Test Cohort (who we recruit)

GSD studio workflow is rarely one app. The **first testers** are students who use:

| Tool | Typical use |
|------|-------------|
| **Rhino** | 3D model, massing, fabrication geometry |
| **Illustrator** | Diagrams, linework, analytical drawings |
| **InDesign** | Boards, pin-ups, spreads, layout |

We do **not** ask them to change workflow. We add memory to each tool they already use — **as each adapter ships**.

**Recruiting line (Rhino wave):**

> *"Install OOO for Rhino. Travel your model's history. Land anywhere — exactly."*

**Recruiting line (full cohort, when AI + ID ship):**

> *"Your Rhino model, Illustrator diagrams, and InDesign boards — one project memory."*

---

## Build Order (what we ship, in sequence)

```
1. Rhino           ← BUILD FIRST (MVP 1–5)
2. Grasshopper     ← BUILD SECOND (parametric, inside Rhino ecosystem)
3. Illustrator     ← BUILD THIRD (2D — first test cohort, part 2)
4. InDesign        ← BUILD FOURTH (layouts — first test cohort, part 3)
5. Revit           ← follows
6. AutoCAD         ← follows
7. …               ← other GSD tools as needed
```

### Rule

Finish **MVP 1 in Rhino** before any other adapter.  
Finish **Grasshopper** before Illustrator (parametric → baked geometry link).  
**Illustrator + InDesign** complete the first test cohort.  
**Revit and others** come after the Rhino + 2D story is proven.

---

## Phase 1 — Rhino (build first, test first)

**Why first:** Core 3D model. Every GSD studio. Stable object GUIDs. Plugin-friendly.

**Student story:** *"I work in Rhino like always — but my model has a memory."*

| MVP | Stance |
|-----|--------|
| 1 | *"I can travel through the complete history of my Rhino model — and land on any moment exactly as it was."* |
| 2 | *"I can explore a whole other direction without losing or breaking my main design."* |
| 3 | *"I can find not just what changed, but why we changed it."* |
| 4 | *"My studio partner and I can work on the same Rhino project and nothing disappears."* |
| 5 | *"I can ask my Rhino project a question and get an answer grounded in what actually happened."* |

**Test gate:** MVP 1 stance true for Rhino before Grasshopper starts.

---

## Phase 2 — Grasshopper (build second)

**Why next:** Same session as Rhino. Parametric definitions + baked geometry. Options studios depend on it.

**Student story:** *"My Grasshopper definition has a memory — parameters and geometry together."*

**Stance (additive):**

> *"I can travel through the history of my parametric model — sliders, definitions, and baked result."*

Builds on Rhino adapter. Same OOO project as parent Rhino file.

---

## Phase 3 — Illustrator (build third, first test cohort)

**Why in first test:** Diagrams and analytical drawings are half the pin-up. 2D spatial memory — layers, paths, artboards.

**Student story:** *"My diagrams remember too — not just the final PDF."*

**Stance:**

> *"I can travel through the complete history of my Illustrator document — and land on any moment exactly as it was."*

**OOO notes:** 2D primitives — curves, profiles, layers. Lighter geometry pool. Same project links to Rhino model via OOO project ID.

---

## Phase 4 — InDesign (build fourth, first test cohort)

**Why in first test:** Boards and pin-ups. Layout memory — spreads, placed graphics, type, positions.

**Student story:** *"My board iterations are part of the project memory — not lost exports."*

**Stance:**

> *"I can travel through the complete history of my InDesign layout — and land on any pin-up exactly as it was."*

**OOO notes:** Spatial deltas dominate (frames moved, images swapped). Links to Illustrator/Rhino assets via relations, not duplicate geometry.

---

## Phase 5+ — Revit, AutoCAD, others (follow)

| Tool | When | Why later |
|------|------|-----------|
| **Revit** | After first cohort proven | BIM studios; heavier adapter |
| **AutoCAD** | After Revit or parallel | 2D documentation |
| **Blender, etc.** | As demand | Elective GSD courses |

**Revit stance (when it ships):**

> *"I can travel through my building model's history — exactly as it was."*

---

## One Project, Three Apps (first test end state)

```
OOO Project: "Studio 3 — Spring 2026"
├── Timeline: main
│   ├── records from Rhino      (3D)
│   ├── records from Grasshopper (parametric)
│   ├── records from Illustrator (diagrams)
│   └── records from InDesign    (boards)
└── Cognition: decisions span all tools
```

A decision on the Rhino model can reference the InDesign board that presented it. One memory — many tools.

---

## What We Ship When

| Order | Ship | Test cohort |
|-------|------|-------------|
| 1 | OOO for Rhino — MVP 1 | Rhino-only testers |
| 2 | Rhino MVP 2–5 | Same testers |
| 3 | Esi for Grasshopper | Rhino + GH testers |
| 4 | Esi for Illustrator — MVP 1 | **First full cohort** joins for 2D |
| 5 | Esi for InDesign — MVP 1 | **First full cohort** complete |
| 6+ | Revit, AutoCAD, … | Expanded cohort |

---

## Architecture

```
┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│ Rhino + Esi │  │ Illustrator │  │  InDesign   │
│  (+ GH)     │  │  + Esi      │  │  + Esi      │
└──────┬──────┘  └──────┬──────┘  └──────┬──────┘
       │                │                │
       └────────────────┼────────────────┘
                        │
                 ┌──────▼──────┐
                 │  OOO Core   │
                 │ one project │
                 └─────────────┘
```

---

## Related

- [MVP Rollout](mvp-rollout.md) — stances and pass tests
- [Rhino Adapter](adapters/rhino.md)
- [Esi](adapters/esi.md)
