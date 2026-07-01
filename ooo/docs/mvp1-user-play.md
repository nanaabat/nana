# MVP 1 User Play — Opening Rhino to "I Can Travel"

A scene-by-scene walkthrough of what a GSD student experiences on **Step 1** — and what must work at each beat.

**Stance payoff:**

> *"I can travel through the complete history of my Rhino model — and land on any moment exactly as it was."*

---

## Cast

| Role | Who |
|------|-----|
| **Maya** | GSD student, studio project due in two weeks |
| **Rhino** | Where she models |
| **Esi** | Plugin panel — History, Land |
| **OOO** | Memory service (invisible to Maya) |

---

## Act 1 — Arrival (0:00)

**Scene:** Maya opens Rhino for Tuesday studio.

1. She double-clicks Rhino. Normal startup.
2. **Esi** loads with Rhino (installed once). Small panel docks on the right: **History**.
3. OOO local service is already running (bundled — she didn't start anything).
4. She opens `studio-massing.3dm` — a file she started last week.

**What Maya sees:** Rhino, familiar. New panel: **History** (empty or "syncing…" then quiet).

**What must work:** Plugin loads without error. OOO connects. No modal, no tutorial wall.

---

## Act 2 — Designing (0:05 – 0:45)

**Scene:** Maya models for forty minutes. She forgets Esi exists.

| Maya does | Esi / OOO (silent) |
|-----------|------------------|
| Draws a floor slab | Record: geometry created |
| Extrudes three massing blocks | Records: one per command complete |
| Moves east block 6m | Record: spatial only (no full mesh copy) |
| Changes west block material to concrete | Record: material only |
| Trims a corner | Record: geometry modified |
| Undo one trim (Rhino Undo) | **No** OOO record — local undo only |
| Keeps working | History list grows in panel — quietly |

**What Maya sees:** Rhino only. Maybe a thin line in History: *"Move object"*, *"Change material"* — she doesn't have to click anything.

**What must work:** One transaction = one record. Capture on **command end**, not mousemove. Records stay small. Rhino doesn't lag.

---

## Act 3 — The Mistake (0:46)

**Scene:** Maya moves the central core the wrong way. It feels wrong immediately.

**Old workflow:** Undo until hope runs out — or Save-As panic — or rebuild.

**New moment:** She glances at **History**. Scrolls. Sees:

```
4:12 PM  Change material — west block
3:58 PM  Move object — east block
3:41 PM  Trim — corner massing
3:22 PM  Extrude — block C
…
```

She remembers: *before the core move* was around 3:58.

---

## Act 4 — Travel (0:48)

**Scene:** Maya clicks **3:58 PM — Move object, east block**.

1. Esi asks: **"Land here?"** — not scary, one button.
2. She confirms **Land**.
3. Brief pause (1–3 seconds). Rhino viewport updates.
4. The central core is **back** where it was before she moved it wrong.
5. East block is still at 6m. West block is still concrete. Corner trim is still there.

**Behind the scenes:**
- Esi calls `pull_configuration(record at 3:58)`
- OOO replays memory to that moment
- Rhino adapter updates objects in place (same GUIDs where possible)

**What Maya feels:** *"That's exactly what I had."*

**What must work:** Exact geometry, materials, positions. Not approximate. Not "close."

---

## Act 5 — Forward Again (0:50)

**Scene:** She doesn't want to stay in the past forever.

1. She scrolls History to top: **Latest**.
2. Clicks **Land** (or **Return to now**).
3. Model returns to 4:12 state — including the "wrong" core move if she hadn't undone it in Rhino, OR she can land on latest after fixing.

**What must work:** Travel is **bidirectional**. History is not a trap. Latest is always reachable.

---

## Act 6 — Crit Tomorrow (next day)

**Scene:** Pin-up prep. Juror last week liked an earlier proportion.

1. Maya opens same file.
2. History is **still there** — closed laptop didn't kill memory.
3. She lands on **Monday 2 PM** — the proportion she wants to show.
4. She models forward from there, or exports view for board.

**Stance line — she says it out loud to her desk mate:**

> *"I can travel through the complete history of my Rhino model — and land on any moment exactly as it was."*

---

## Act 7 — What She Doesn't Do Yet (Step 2+)

| She tries… | MVP 1 | Later |
|------------|-------|-------|
| Keep Option A and Option B alive | Save-As copy | Step 2 — New option |
| Write why she moved core | Sticky note | Step 3 — Decision on record |
| Partner edits same file | awkward | Step 4 — Team |
| Ask "what changed this week?" | scrolls History manually | Step 5 — Ask |

**The Save-As moment** is the hook for Step 2. MVP 1 is working when she travels instead of duplicating files.

---

## Beat Sheet (product checklist)

| Beat | User action | Must work |
|------|-------------|-----------|
| 1 | Open Rhino | Esi panel present |
| 2 | Model normally | Auto-capture, no friction |
| 3 | Glance History | Readable story, not debug log |
| 4 | Click moment → Land | Exact state < 3s |
| 5 | Return to latest | Forward travel |
| 6 | Close → reopen | Memory persists |
| 7 | Say the stance | Honest yes |

---

## One-Paragraph Version

Maya opens Rhino. Esi is there. She models for an hour — extrusions, moves, materials — and never taps "save memory." When she ruins a move, she opens History, scrolls to before the mistake, hits **Land**, and her model becomes exactly what it was at that moment. She goes back to latest. Next day, Monday's pin-up version is still one click away. She tells her desk mate: *"I can travel through the complete history of my Rhino model — and land on any moment exactly as it was."*

---

## Related

- [MVP Rollout](mvp-rollout.md) — Step 1 gate
- [MVP 1 Architecture](mvp1-architecture-and-discovery.md) — plugin + service
- [Rhino Adapter](adapters/rhino.md)
