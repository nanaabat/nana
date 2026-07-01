# MVP Rollout — Step by Step

**One rule:** Do not start the next step until the current step is **successful**. Success = testers can say the **stance** honestly + **pass criteria** are met.

**First test cohort:** GSD students on Rhino, Illustrator, and InDesign.  
**Build order:** Rhino (Steps 1–5) → Grasshopper → Illustrator → InDesign → then Revit and others.

See also: [GSD Story](gsd-story.md) · [Rhino Adapter](adapters/rhino.md) · [Implementation Plan](implementation-plan.md)

---

## The Sequence at a Glance

```
STEP 0   OOO core works (internal)
   ↓
STEP 1   Rhino — travel history          ← first testers enter here
   ↓
STEP 2   Rhino — design options
   ↓
STEP 3   Rhino — why / decisions
   ↓
STEP 4   Rhino — studio partner
   ↓
STEP 5   Rhino — ask the project
   ↓
STEP 6   Grasshopper — parametric memory
   ↓
STEP 7   Illustrator — diagram memory
   ↓
STEP 8   InDesign — board memory         ← first test cohort complete
   ↓
STEP 9+  Revit, AutoCAD, firm memory…
```

---

## STEP 0 — OOO Core (internal, no students yet)

**Goal:** Prove the memory loop works before any Rhino plugin.

### What must work

| # | Accomplishment |
|---|----------------|
| 0.1 | Submit a record → stored append-only |
| 0.2 | Geometry pool stores blobs by hash; records stay small |
| 0.3 | Replay records → Configuration matches expected state |
| 0.4 | Pull configuration at any record → exact SpatialEntity state |
| 0.5 | CLI/API demo: submit chain of 10 records, land on record 3, state is exact |

### Pass criteria

✅ Golden fixture tests pass  
✅ `submit_record` < 50ms local; replay 100 records < 2s  
✅ No CAD app required — API/CLI only  

### Do not proceed to Step 1 until

All 0.1–0.5 pass. **Rhino plugin is pointless if OOO cannot replay exactly.**

---

## STEP 1 — Rhino: Travel History (MVP 1)

**Goal:** First GSD testers. Memory = time travel through the Rhino model.

**Built in sub-stages:** 1A See → 1B Land spatial → 1C Land material → 1D Land geometry → 1E Persist → 1F Trust. See [MVP 1 Sub-Stages](mvp1-sub-stages.md).

**OOO for Rhino** (connector) for Step 1 — History UI in panel, Land updates Rhino doc. OOO Core is a separate service. Esi account optional for MVP 1 alpha.

### Stance (tester must be able to say)

> *"I can travel through the complete history of my Rhino model — and land on any moment exactly as it was."*

### What we ship

| Piece | Delivers |
|-------|----------|
| OOO | Records, replay, pull (Phase 0–1) |
| Rhino adapter | Capture move, material, geometry edits on command end |
| OOO for Rhino | History panel, land on moment, restore |

### What testers do

1. Install OOO for Rhino. Model in Rhino as usual.
2. Make 5–10 edits in a session.
3. Open History → scroll timeline → land on earlier moment.
4. Confirm model is **exactly** as remembered.
5. Close Rhino, reopen, travel again.

### Pass criteria

| # | Test | Pass = |
|---|------|--------|
| 1.1 | Move object, land before move | Position restored |
| 1.2 | Change color/material, land before | Old appearance back |
| 1.3 | Edit geometry, land before | Old shape back |
| 1.4 | Close + reopen, land on old moment | Still exact |
| 1.5 | 5+ testers on real studio work | All say stance is **true** |
| 1.6 | One week, 10+ landings per tester | Zero "that's wrong" reports |

### Not in scope yet

Options/branches, decisions, team editing, Grasshopper, Illustrator, InDesign, ask/AI.

### Do not proceed to Step 2 until

**1.5 and 1.6 pass.** If geometry is wrong on landing, **stop and fix**. No options feature until travel is trustworthy.

---

## STEP 2 — Rhino: Design Options (MVP 2)

**Goal:** Parallel explorations without breaking main design.

### Stance

> *"I can explore a whole other direction without losing or breaking my main design."*

### What we ship

| Piece | Delivers |
|-------|----------|
| OOO | Timelines (fork), markers, merge/reconcile basics |
| OOO for Rhino | "New option", switch main/option, merge UI |

### What testers do

1. Work on **main** design.
2. Create **Option B** from today.
3. Change Option B aggressively — switch to main, confirm untouched.
4. Merge best of Option B into main.

### Pass criteria

| # | Test | Pass = |
|---|------|--------|
| 2.1 | Edit option only | Main unchanged |
| 2.2 | Edit main only | Option unchanged |
| 2.3 | Merge into main | Correct changes; full history preserved |
| 2.4 | 3 real studio option studies | No corrupted main |
| 2.5 | Testers say stance is **true** | — |

### Do not proceed to Step 3 until

**2.4 and 2.5 pass.**

---

## STEP 3 — Rhino: Why (MVP 3)

**Goal:** Memory includes reasoning, not just geometry.

### Stance

> *"I can find not just what changed, but why we changed it."*

### What we ship

| Piece | Delivers |
|-------|----------|
| OOO | attach_memory, cognition index, search |
| OOO for Rhino | Add decision/comment on history entry, search |

### What testers do

1. Attach decision to a past change ("moved core for light").
2. Search days later — find it linked to right moment.
3. New person opens project — understands without verbal briefing.

### Pass criteria

| # | Test | Pass = |
|---|------|--------|
| 3.1 | Decision attached days after change | Still linked to correct record |
| 3.2 | Keyword search | Finds right decision + entity |
| 3.3 | New reader | Understands "why" from Esi alone |
| 3.4 | Testers prefer Esi search over Slack for "why" | 3+ real cases |
| 3.5 | Testers say stance is **true** | — |

### Do not proceed to Step 4 until

**3.4 and 3.5 pass.**

---

## STEP 4 — Rhino: Studio Partner (MVP 4)

**Goal:** Two+ people, same project, nothing lost.

### Stance

> *"My studio partner and I can work on the same Rhino project and nothing disappears."*

### What we ship

| Piece | Delivers |
|-------|----------|
| OOO | Multi-actor records, concurrent submit, conflict/fork |
| OOO for Rhino | Team timeline, conflict prompts, permissions |

### What testers do

1. Partner A and B edit same project same day.
2. Different objects — both changes remain.
3. Same object conflict — Esi surfaces it; nothing silently overwritten.
4. Both land on last Tuesday — same state.

### Pass criteria

| # | Test | Pass = |
|---|------|--------|
| 4.1 | Non-overlapping edits | Both kept |
| 4.2 | Overlapping edit | Conflict shown; work not lost |
| 4.3 | Studio team 3+, one week | No lost work |
| 4.4 | Testers say stance is **true** | — |

### Do not proceed to Step 5 until

**4.3 and 4.4 pass.**

---

## STEP 5 — Rhino: Ask the Project (MVP 5)

**Goal:** Plain-language questions answered from real history.

### Stance

> *"I can ask my Rhino project a question and get an answer grounded in what actually happened."*

### What we ship

| Piece | Delivers |
|-------|----------|
| OOO | assemble_context for agents |
| OOO for Rhino | Ask panel — questions in, answers from memory |

### What testers do

1. Ask: "What changed before pin-up?"
2. Ask: "Why did we move the stair?"
3. Verify answers against known history — not guesses.

### Pass criteria

| # | Test | Pass = |
|---|------|--------|
| 5.1 | Factual questions | Match actual records |
| 5.2 | "Why" questions | Use attached decisions when present |
| 5.3 | Trusted at review/pin-up | Leads would use in crit |
| 5.4 | Testers say stance is **true** | — |

### Do not proceed to Step 6 until

**5.3 and 5.4 pass.** Rhino vertical is **complete**.

---

## STEP 6 — Grasshopper: Parametric Memory

**Goal:** GH definitions and baked geometry share project memory with Rhino.

### Stance

> *"I can travel through the history of my parametric model — sliders, definitions, and baked result."*

### What we ship

| Piece | Delivers |
|-------|----------|
| OOO | ParametricDef (G2), same project as Rhino file |
| Esi for GH | Capture slider changes, bake events, history + land |

### Pass criteria

| # | Test | Pass = |
|---|------|--------|
| 6.1 | Slider change → record | Replay restores parameter state |
| 6.2 | Bake to Rhino | Rhino object + GH record linked |
| 6.3 | Land on moment before bake | Prior GH + Rhino state exact |
| 6.4 | Testers say stance is **true** | — |

### Do not proceed to Step 7 until

**6.4 pass** and Step 1 stance still holds for Rhino-only workflows.

---

## STEP 7 — Illustrator: Diagram Memory

**Goal:** First test cohort — 2D diagrams have same travel memory.

### Stance

> *"I can travel through the complete history of my Illustrator document — and land on any moment exactly as it was."*

### What we ship

| Piece | Delivers |
|-------|----------|
| OOO | 2D curves/profiles, same project_id as Rhino |
| Esi for Illustrator | History + land for paths, layers, appearance |

### Pass criteria

| # | Test | Pass = |
|---|------|--------|
| 7.1 | Edit path, land before | Exact path state |
| 7.2 | Layer/appearance change | Restored correctly |
| 7.3 | Same OOO project as Rhino assignment | Linked by project |
| 7.4 | Testers say stance is **true** | — |

### Do not proceed to Step 8 until

**7.4 pass.**

---

## STEP 8 — InDesign: Board Memory

**Goal:** First test cohort complete — pin-up layouts remember.

### Stance

> *"I can travel through the complete history of my InDesign layout — and land on any pin-up exactly as it was."*

### What we ship

| Piece | Delivers |
|-------|----------|
| OOO | Layout/spatial deltas, relations to AI/Rhino assets |
| Esi for InDesign | History + land for spreads and frames |

### Pass criteria

| # | Test | Pass = |
|---|------|--------|
| 8.1 | Move frame, land before | Layout restored |
| 8.2 | Swap placed image | Prior image back on land |
| 8.3 | Full studio pin-up iteration | Travel across board versions |
| 8.4 | Testers say stance is **true** | — |
| 8.5 | **Cohort stance:** Rhino + AI + ID = one project story | Crit-ready |

### Do not proceed to Step 9 until

**8.4 and 8.5 pass.** **First test cohort is complete.**

---

## STEP 9+ — Expand (after first cohort)

| Step | Application | Gate |
|------|-------------|------|
| 9 | Revit | MVP 1 stance true for BIM model travel |
| 10 | AutoCAD | MVP 1 stance for drawing travel |
| 11 | Firm memory | Cross-project search, org scale |
| 12 | More agents | Custom firm AI on OOO API |

Each new app **starts at its own Step 1 stance** (travel + exact) before that app's MVP 2–5.

---

## Gate Summary Table

| Step | App | Stance in one line | Gate to next |
|------|-----|-------------------|--------------|
| **0** | OOO | Core replay exact | Golden tests pass |
| **1** | Rhino | Travel history, land exact | 5+ testers, 0 wrong landings / week |
| **2** | Rhino | Options without breaking main | 3 option studies, stance true |
| **3** | Rhino | Find what + why | Search beats Slack for why |
| **4** | Rhino | Partner, nothing lost | Team 3+, one week clean |
| **5** | Rhino | Ask, grounded answers | Trusted at crit |
| **6** | Grasshopper | Parametric travel | Stance true |
| **7** | Illustrator | Diagram travel | Stance true |
| **8** | InDesign | Board travel | Full cohort story works |
| **9+** | Revit… | Per-app travel first | Per-app gates |

---

## Stance Card

```
STEP 1  "I travel my Rhino model's history — land exactly."
STEP 2  "I explore another direction without breaking main."
STEP 3  "I find what changed AND why."
STEP 4  "My partner and I — nothing disappears."
STEP 5  "I ask my project — real answers."
STEP 6  "My Grasshopper definition remembers."
STEP 7  "My Illustrator diagrams remember."
STEP 8  "My InDesign boards remember."
```

**Never skip a step. Never soften a gate.**

---

## First Tester Script (Step 1 only)

```
1. Install OOO for Rhino. Open Rhino.
2. Build studio-scale geometry (massing, room, facade).
3. Make 5–10 real edits (move, resize, material).
4. History → land on earlier moment → exact?
5. Land on latest, middle, beginning.
6. Close, reopen, land again.
7. Answer: is Step 1 stance true? Yes / No
```

**No** → fix Step 1. Do not recruit for Step 2.
