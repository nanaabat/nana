# II.I living mark: story bible + product twins

Canonical motion for the brand lockup. **Four actors only.** No extra drawings, bubbles, rails, or brows.

**What II.I is (one line):** Public process you can walk into, talk through, comment on, design from, and scrub. Not a static photo dump.

**Word list:** II.I · Fork · Love · Comment · Scrub · Chronicle · Follow

---

## Cast

| ID | Glyph | Color | Home (viewBox 480×300) | Role |
|---|---|---|---|---|
| **I₁** | Left stem | `currentColor` | `x=171 y=76 w=20 h=100` | First walker / left of shapes |
| **I₂** | Middle stem | same | `x=209 y=76 w=20 h=100` | Center / snake mid / triangle base |
| **·** | Period | `#d4ff00` lime | `x=247 y=160 w=16 h=16` | Late arriver, claim seat, mood, reply, scrub head |
| **I₃** | Right stem | same | `x=281 y=76 w=20 h=100` | Last stem / right of shapes |

Rest lockup reads as **II.I**.

Hard rules:

1. Only these four shapes move, scale, rotate, or morph.
2. Lime is the only accent.
3. No comment cards, speech ticks, timeline rails, or CAD strokes.
4. `prefers-reduced-motion` → rest lockup only.
5. Modes: `hero` (loop), `compact` (once then rest), `still` (no motion).

Loop length: **36s** hero / **30s** compact. Implementation: `app/ii1-mark.css`, `components/brand/Ii1AnimatedMark.tsx`.

---

## Mark beats → product verbs

| Mark beat | Product meaning | Make this true in product |
|---|---|---|
| Walk in L→R (hurried; · last) | Arrive on someone’s work | Guest can open `/m/{id}` without signing in first |
| Bully the · (try start → between → settle) | Attention / discovery | For You ranking, similar moments, Finding similar that lands |
| Lean in (talk / laugh; · carries mood) | Follow / talk | Follow, messages, Following tab with a clear empty state |
| · morphs into a reply | Comment | Comments as short process notes, not chat spam |
| Tip join → snake line → gather triangle; · scrubs | Design / Fork + Scrub | Fork (media + vault); process matrix / stamps / Chronicle scrub |

If a beat in the logo has no twin in the app, cut the beat or ship the twin.

---

## Story 1: Walk in (hurried; · last)

**Product:** Arrive. Guest opens `/m/{id}` and looks.

**Picture:** I₁ → I₂ → I₃ hurry in from stage left with a human step bounce. Lime · trails and catches up. Stems near home; · is **not** in the period seat yet.

**Keyframe band:** 0%–20%.

---

## Story 2: Bully the · (find the middle)

**Product:** Discovery / attention. · wants the seat between them.

**Picture:** · tries beside I₁ (beginning) → between I₁·I₂ → settles between I₂·I₃ (period seat). Stems flinch toward each try.

**Keyframe band:** 20%–32%.

---

## Story 3: Lean in (talk / laugh)

**Product:** Follow / Talk. Bodies lean; · bob/scale is the laugh track.

**Picture:** Huddle lean with a double pulse (excite / laugh). No brows, no ticks.

**Keyframe band:** 32%–42%.

---

## Story 4: Comment (· is the reply)

**Product:** Comment. Short process notes.

**Picture:** · leaves the seat, morphs into a reply pill at I₁, then I₂, then I₃. Stems lean toward the active voice. · collapses back toward center.

**Keyframe band:** 42%–56%.

---

## Story 5: Design (snake → triangle; · scrubs)

**Product:** Design / Fork + Scrub as one continuous make gesture.

**Picture:**

1. Tip join (three meet at a tip).
2. **Snake line:** three segments wave as one continuous line; · rides the wave.
3. **Gather into a triangle** and hold (left leg / base / right leg; · at apex then scrub sides).
4. Unwind to rest.

**Keyframe band:** 56%–88%.

---

## Story 6: Rest

**Product:** Brand lockup. II.I is home.

All four at home. Hero loops. Compact freezes. Still never moves.

**Keyframe band:** 88%–100%.

---

## Timing table (36s = 100%)

| % | Story |
|---|---|
| 0–4 | Off-stage / ready |
| 4–20 | Walk (· last) |
| 20–32 | Bully → settle |
| 32–42 | Lean in |
| 42–56 | Comment morph |
| 56–88 | Tip → snake → triangle + scrub |
| 88–100 | Rest |

---

## Modes + placement

| Mode | Duration | Loop | Surfaces |
|---|---|---|---|
| `hero` | 36s | infinite | Welcome |
| `compact` | 30s | once → rest | Feed rail, phone top, immersive chrome |
| `still` | — | none | Cards, profile, search, reduced-motion |

Optional later: install / empty For You / share sheet header. Compact must stay readable at ~40px.

---

## Translation checklist

- [x] Walk from left edge; · last; hurried steps
- [x] Bully: I₁ → between I₁·I₂ → settle I₂·I₃
- [x] Lean = posture + · mood only
- [x] Comment = · morph only
- [x] Design = snake line then gather triangle; · scrubs
- [x] Rest = exact home geometry
- [ ] No glow / purple on Sign up chrome
- [ ] Guest `?next=` proven on a real AWS public post (not only demos)
- [ ] Share / OG proven on esi-test / tryesi (localhost cannot prove crawler unfurl)

---

## Ship order (product)

1. Lock animation (walk → bully → lean → comment → snake/triangle scrub → rest) — done in CSS
2. Wire mark welcome + feed compact — done
3. Close guest + `?next=` on real posts (Create Sign up, Follow returns to `/m/{id}`, Messages soft empty)
4. Scrub + Fork as signature actions (feed teach-once scrub hint; Fork landings)
5. Share / OG on esi-test
6. Ops checklist per host (esi-test · p4x2q8 · tryesi)
