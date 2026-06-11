# MVP 1 Sub-Stages — Esi Inside Rhino

MVP 1 is one **stance**, but we build and test it in **sub-stages**. Each sub-stage is shippable to internal testers; the full stance is true only at **1F**.

Related: [User Play](mvp1-user-play.md) · [Architecture](mvp1-architecture-and-discovery.md) · [MVP Rollout](mvp-rollout.md)

---

## Is Esi inside Rhino a problem?

**For MVP 1: No. It is required.**

| Concern | Answer |
|---------|--------|
| "Esi trapped in Rhino?" | Esi is the **experience**; Rhino is the **first host**. Illustrator and InDesign get their own Esi panels later. |
| "OOO trapped in Rhino?" | **No.** OOO is a separate service. Only the thin plugin talks to Rhino. |
| History in Esi, model in Rhino? | **Correct split.** Esi = timeline UI. Rhino = live geometry. Land = Esi tells Rhino what to become. |
| Wrong long-term bet? | Only if we put OOO **inside** the plugin. We don't. |

```
┌─────────────────────────────────────────────┐
│  RHINO DOCUMENT          ESI PANEL         │
│  (live model)            (memory UI)       │
│                                            │
│  blocks, surfaces   ←──  History list      │
│  materials          ←──  [ Land ] button   │
│  transforms              scroll timeline   │
│                                            │
│         ▲ restore          │ read records │
│         │                  ▼               │
│         └──────── OOO service ─────────────┘
│                    (records + pool)
└─────────────────────────────────────────────┘
```

**Esi is not a second modeler.** It does not hold geometry. It holds **the story** and **commands Rhino** on land.

---

## The play, split by responsibility

| Moment in play | Rhino | Esi panel | OOO |
|----------------|-------|-----------|-----|
| Open file | Shows model | Shows empty or synced history | Loads project |
| Move block | Object moves | New line: "Move object" | Appends spatial record |
| Scroll history | Nothing yet | Highlights moments | Serves record list |
| Click Land | **Doc updates** | Confirms, shows "you are here" | Replays → Configuration |
| Return to latest | Doc updates | Head marker | Replay to head |

**Possible first:** See history (1A) before Land works (1B+).  
**Not possible first:** Land without capture.  
**Not possible without plugin:** Exact restore — must update Rhino objects in-process.

---

## MVP 1 Sub-Stages

Full stance (1F):

> *"I can travel through the complete history of my Rhino model — and land on any moment exactly as it was."*

### 1A — **See** (history appears)

**Tester can say:** *"Esi shows me the story of my session as I work."*

| Ship | Detail |
|------|--------|
| Capture | Spatial moves only (simplest) |
| UI | History list: time, label, actor |
| Land | **Off** — view only |
| OOO | submit_record + get_lineage |

**Pass:** 10 commands → 10 readable lines. No Rhino lag.

**Not yet:** Restore, materials, geometry edits, cross-session.

---

### 1B — **Land spatial** (move, rotate, scale)

**Tester can say:** *"I can land on an earlier moment and get positions back exactly."*

| Ship | Detail |
|------|--------|
| Capture | Spatial deltas |
| UI | Land button on spatial records |
| Restore | Update transforms on existing objects by `rhino:{guid}` |

**Pass:** Move object → land before move → position exact. Shape unchanged.

**Not yet:** Shape or material changes on land.

---

### 1C — **Land material** (color, material)

**Tester can say:** *"Landing restores how things looked, not just where they were."*

| Ship | Detail |
|------|--------|
| Capture | Material/color deltas |
| Restore | Appearance on land |

**Pass:** Change material → land before → old material back (positions from 1B still hold).

---

### 1D — **Land geometry** (shape edits)

**Tester can say:** *"Landing restores the actual shape — trim, extrude, all of it."*

| Ship | Detail |
|------|--------|
| Capture | Geometry channel + ooo-mesh-v1 pool |
| Restore | Replace geometry refs on land |

**Pass:** Trim solid → land before trim → untrimmed exact.

**Hardest sub-stage** — pool, tessellation, GUID stability.

---

### 1E — **Persist** (close and return)

**Tester can say:** *"My history survives closing Rhino."*

| Ship | Detail |
|------|--------|
| OOO | Project bound to file path or explicit project id |
| UI | Full timeline on reopen |

**Pass:** Close Rhino → reopen same file → land on yesterday's moment → exact.

---

### 1F — **Trust** (full MVP 1 stance)

**Tester can say the full stance** — travel + exact across spatial, material, geometry, sessions.

| Ship | Detail |
|------|--------|
| Polish | History labels, "Return to latest", land confirm |
| Perf | Land < 3s studio model |
| Gate | 5+ testers, zero wrong landings / week |

**Pass:** [MVP Rollout Step 1](mvp-rollout.md) gate.

---

## Build order (strict)

```
1A See     →  1B Land spatial  →  1C Land material  →  1D Land geometry
                                                              ↓
                                                         1E Persist
                                                              ↓
                                                         1F Trust gate
```

Do not build 1D before 1B works — geometry is useless if positions drift.  
Do not invite GSD cohort until **1E** minimum; full stance at **1F**.

---

## What to test at each sub-stage

| Sub | Script |
|-----|--------|
| **1A** | Model 10 min. History grows. No land button. |
| **1B** | Move only. Land. Position exact. |
| **1C** | Move + recolor. Land before color. Both exact. |
| **1D** | Trim or extrude. Land before. Shape exact. |
| **1E** | Quit Rhino. Reopen. Land. |
| **1F** | Full studio session. Say stance. |

---

## Internal vs external testers

| Sub-stage | Who |
|-----------|-----|
| 1A–1B | Team only |
| 1C–1D | 2–3 friendly students |
| 1E–1F | First GSD cohort (5+) |

---

## Long-term: Esi leaves Rhino only as new hosts

| Phase | Esi surface |
|-------|-------------|
| MVP 1 | **Inside Rhino** (plugin) |
| Step 6 | Inside Grasshopper / same Rhino plugin |
| Step 7–8 | **Inside Illustrator, InDesign** |
| Later | Web **viewer** for memory (read-only travel?) — optional, not MVP 1 |

OOO project memory is **one timeline**; each app has its own Esi host panel. Rhino-first is not a cage — it's the first door.

---

## Sub-stage summary table

| Sub | One line | Land? |
|-----|----------|-------|
| **1A** | See the story | No |
| **1B** | Land positions | Spatial |
| **1C** | Land appearance | + Material |
| **1D** | Land shape | + Geometry |
| **1E** | History survives restart | All channels |
| **1F** | Full stance + trust gate | Polished |

---

## Answer: one play, three beats at MVP 1A

Even **1A alone** is a partial play:

1. Open Rhino — Esi panel there.  
2. Model — lines appear in History.  
3. Maya says: *"I can see the complete story of my model so far."*

That's not the full stance yet — but it validates capture and the **Esi-inside-Rhino** split before we risk Land.
