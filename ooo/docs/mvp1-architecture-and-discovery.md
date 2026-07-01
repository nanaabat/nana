# MVP 1 — Architecture & Discovery Questions

Two decisions before build: **where OOO Core lives vs connectors vs Rhino**, and **what to ask testers** so Step 1 is compelling enough to earn Step 2.

**Product split:** OOO is the engine we sell. Esi is the platform (like GitHub). The Rhino plugin is **OOO for Rhino** — a connector, not Esi. See [Platform Model](platform-model.md).

---

## Should OOO be a plugin in Rhino?

**No.** OOO is not a Rhino plugin.

| Component | What it is | Where it runs |
|-----------|------------|---------------|
| **OOO Core** | Memory engine (store, replay, pull) | Local service, Esi cloud, or enterprise — **outside Rhino** |
| **Esi** | Platform (accounts, projects, org memory) | Web + cloud — **not a plugin** |
| **OOO for Rhino** | Connector — UI + capture/restore | **Rhino plugin** |
| **Rhino adapter** | Capture + restore glue | **Inside the connector** (same binary as OOO for Rhino) |

```
┌─────────────────────────────────────────┐
│  Rhino                                   │
│  ┌───────────────────────────────────┐  │
│  │  OOO for Rhino (connector)         │  │
│  │  • History panel (UI)              │  │
│  │  • Land / restore (UX)             │  │
│  │  • Adapter: hooks commands         │  │
│  │    → submit_record                 │  │
│  │    ← pull_configuration            │  │
│  └──────────────┬────────────────────┘  │
└─────────────────┼────────────────────────┘
                  │ HTTP/gRPC (OOO protocol)
           ┌──────▼──────┐
           │  OOO Core   │  ← not a plugin; a service
           │  record log │
           │  geom pool  │
           └─────────────┘
```

### Why not OOO inside Rhino?

- OOO must also serve Illustrator, InDesign, Grasshopper later — one memory, many adapters.
- OOO outlives any single CAD process (Rhino crashes; memory persists).
- Team collab (Step 4) needs a shared canonical log — natural as a service.

### Why the connector must be in Rhino (for MVP 1)

- **Capture:** Reliable record = hook `EndCommand`, object transforms, material changes **in-process**. A separate app watching files will miss moments and break exactness.
- **Restore:** "Land on moment" = update Rhino doc objects in place. Must be in-process.
- **Stance:** Student says travel through **Rhino model** — UX lives where they model.

### Why not memory UI as a separate desktop app (MVP 1)?

A sidecar app can work later for **viewing** history, but MVP 1 should not depend on it for capture or land. Too much friction; too easy to drift from exact.

**MVP 1 ship shape:** Single install — **OOO for Rhino connector** — talks to **local OOO Core** (bundled, starts with Rhino). Esi account optional until team sync (Step 4).

---

## How recording happens (figure this in the plugin)

Recording is **not** manual save. The adapter decides:

| Event | Record? |
|-------|---------|
| Command completes (move, trim, extrude…) | Yes — one transaction |
| Material/color change committed | Yes |
| Mousemove during drag | No — buffer until command end |
| Rhino Undo | No OOO record (local undo only) |
| User clicks "Land" on history | Pull, not submit |

**Open engineering questions** (resolve in prototype week):

1. Record on every command or batch per N minutes? → **Every completed command** (per ADR-002).
2. Tessellate brep on every geometry change or on land only? → **On submit** (committed state).
3. Local OOO first or cloud? → **Local-first** for MVP 1 latency and offline studio.
4. One OOO project per .3dm file or per studio assignment? → **Per assignment** (may span files later).

---

## What "addictive enough for Step 2" means

Addictive ≠ gamification. It means:

> After two studio sessions, **traveling history feels essential** — and they **hit the wall** that only options (Step 2) solves.

Signals:
- They open History without being told.
- They land on old moments before crit to recover something.
- They **try** to branch explorations and duplicate files / save-as — friction MVP 2 removes.
- They recommend it to a desk mate unprompted.

If they forget Esi exists after week one, Step 1 failed — fix before Step 2.

---

## Questions to ask — before building (design research)

Ask 8–12 GSD students **before or during alpha** (not after Step 1 gate):

### Current pain (validate the problem)

1. When you lose an earlier version of a model, what do you do today? *(Save-as? Duplicate file? Rebuild?)*
2. How often do you wish you could return to "what I had Tuesday" but can't? *(Frequency = urgency)*
3. For pin-up, how do you manage iterations between Rhino, Illustrator, and InDesign? *(Validates later steps; don't build yet)*
4. Do you use Rhino Undo as "history"? Where does it fail you? *(After close? After save? After crit edits?)*

### MVP 1 fit (validate the stance)

5. If you could **scroll a timeline** and **land** on any past state — exact geometry — would you use it every session? *(Must be "yes, obviously")*
6. What would make you **not trust** a history tool? *(Wrong geometry, slow, scary overwrite — design against these)*
7. How fast must "land" feel? *(Target: < 3 seconds for studio-sized model)*
8. Should history capture be **automatic** or **"save moment"** button? *(Hypothesis: automatic; validate)*

### Addiction / pull toward Step 2

9. When you explore two directions (taller vs wider), how do you keep both alive today? *(File copies? Layers? → MVP 2 pitch)*
10. Have you ever overwritten good work because you stayed on one file? *(Story for options)*
11. What would you do the **first day** you had travel-history? *(Reveals expected workflow)*
12. Would you use this if only **you** had it, or only if **studio partner** too? *(Step 4 priority signal — defer if solo addiction works)*

---

## Questions to ask — after Step 1 alpha (gate to Step 2)

Ask after 1–2 weeks of real studio use. **Score 1–5 or yes/no.**

### Trust (must be high)

| # | Question | Pass hint |
|---|----------|-----------|
| A1 | I trust that landing on a history point shows **exactly** what I had then. | Avg ≥ 4/5 |
| A2 | I have landed on history **without fear** of breaking my model. | Yes for 80%+ |
| A3 | I was wrong about history once — geometry didn't match. | Zero critical reports |

### Habit (addiction)

| # | Question | Pass hint |
|---|----------|-----------|
| B1 | I opened History **without being reminded** this week. | Yes for 60%+ |
| B2 | History saved me time or saved a crit / pin-up moment. | At least 2 stories per 5 testers |
| B3 | I would be **annoyed** if Esi were removed tomorrow. | Yes for 50%+ |
| B4 | I told someone else to try it. | Unprompted referral |

### Friction (must be low)

| # | Question | Pass hint |
|---|----------|-----------|
| C1 | Recording slowed Rhino down noticeably. | No for 90%+ |
| C2 | I understand what each history entry represents. | Avg ≥ 4/5 |
| C3 | Landing is fast enough to use during a crit. | Avg ≥ 4/5 |

### Pull toward Step 2 (options)

| # | Question | Pass hint |
|---|----------|-----------|
| D1 | I wanted to try **two directions at once** and couldn't. | Common yes |
| D2 | I used Save-As or copied the file for an option study. | Validates Step 2 |
| D3 | I would use **"New option"** the week it ships. | Yes for 70%+ |
| D4 | What's missing most? | Top answer = options/branching (not team, not AI) |

### Gate rule

**Proceed to Step 2 when:**
- A1–A3 pass (trust)
- B1 or B2 + (B3 or B4) (habit / addiction)
- C1–C3 pass (low friction)
- D1 + D3 (demand for options)

If trust fails (A), **never** add options — fix exactness first.

---

## Questions to ask — observing behavior (not surveys)

Watch 3 sessions silently or screen-record:

| Observe | Good sign | Bad sign |
|---------|-----------|----------|
| First land | Relief, surprise | Confusion, distrust |
| History scroll | Curiosity, scanning story | Never opens panel |
| After bad edit | Goes to History first | Rebuilds manually |
| Crit prep | Lands on yesterday | Exports static PNG only |
| Option exploration | Save-As another file | — (opportunity for Step 2) |

---

## MVP 1 UX principles (from answers)

Design OOO for Rhino so that:

1. **Invisible capture** — they forget recording is happening.
2. **Visible story** — history reads like a design diary, not a debug log.
3. **One-click land** — no export/import ritual.
4. **Safe forward** — after land, they can return to latest (travel, not trap).
5. **Name moments** — optional label ("before crit") plants seed for Step 3 markers.

---

## Decision summary

| Question | Answer |
|----------|--------|
| OOO plugin in Rhino? | **No** — OOO is a service |
| Esi UI in Rhino? | **Yes** — plugin panel + land |
| Recording where? | **In plugin** (adapter hooks), sends to OOO |
| Separate Esi app MVP 1? | **No** for capture/land; optional later for portfolio |
| When Step 2? | Trust + habit + they **want options** |

---

## Related

- [MVP Rollout](mvp-rollout.md) — Step gates
- [Rhino Adapter](adapters/rhino.md)
- [Esi](adapters/esi.md)
