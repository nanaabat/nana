# ORWD in Rhino: house collaboration plan

**Story:** A user wants to **build a house** in Rhino. ORWD collaborates (text + what they build), shows a **visual proposal**, and on **Accept** puts geometry on the canvas. **Seal** still names moments; opening Seal shows those moments.

Related: [orwd-cursor-for-geometry.md](orwd-cursor-for-geometry.md) · [decisions/018-echo-seal-object.md](decisions/018-echo-seal-object.md)

---

## One loop (Cursor for geometry)

```
Intent: "build a house"
  ├─ Text brief (user types what they want)
  └─ Build on computer (Echo geometry history on the vault - Solo ORWD still reads it)
        ↓
  ORWD Visual next (ranked proposals with evidence)
        ↓
  Visual aid: click row = preview on canvas (not committed)
        ↓
  Accept → explore sandbox + Land rebuild (geometry sticks)
        ↓
  Seal → name this moment; Seal / Look Seal shows moments
```

| Step | Who | What |
|------|-----|------|
| Brief | User | Text: “house, 2 floors, pitched roof…” |
| Build | User + Echo history | Modeling on the computer; chronicle is context |
| Propose | ORWD | Visual next rows (`thumb` / `geom`) |
| Preview | ORWD + Land | Temporary canvas visual aid |
| Accept | User | Explore + commit Land; main stays put |
| Seal | User | Name the accepted moment; moments stay browsable |

**Solo ORWD** still **reads** vault Echo geometry history. Capture / Knife / Zip need Echo. Brief is required when history is thin.

---

## Rhino UX (target)

1. **Brief** text box + **Save brief** (always visible when ORWD is on)
2. **Visual next** list (refreshes after brief save and after modeling)
3. Click row → **preview** (visual aid) + status “Accept to keep on explore”
4. **Accept** → ensure explore + Land commit + status nudge **Seal this moment**
5. **Seal** (existing) → names tip; Look Seal / History shows moments

Do **not** auto-apply on main. Do **not** invent mesh without `evidence_record_ids` at this stage (proposals are grounded in chronicle / structural forks). Later stage may add generative geometry under the same Accept gate.

---

## Build stages

| Stage | Ship | Status |
|-------|------|--------|
| **A** | Brief in Rhino + Save → `/orwd/brief` | Building now |
| **B** | Click = preview; **Accept** = canvas commit + Seal nudge | Done |
| **B2** | `geometry_ready` gate, **Reject** restore, Land quality chip, scope hint | Done |
| **C** | After Accept, optional auto-focus Seal name field | Partial (focus Seal) |
| **D** | Richer visual aid (thumb strip / side panel) | Later |
| **E** | Generative / author massing in viewport (`author_preview`) | In progress (Rhino house/tower draw) |
| **F** | True scoped Land (selection/nodes only, not full doc) | Later |

---

## Example: house

1. Solo ORWD (or Echo+ORWD) → Connect  
2. Brief: `house massing, rectangular plan, pitched roof`  
3. User blocks out a box (if Echo on, history warms; if Solo ORWD, existing vault history still feeds suggest)  
4. Visual next offers grounded next moves / past moments  
5. Click → see preview  
6. Accept → geometry on explore canvas  
7. Seal `House massing v1` → moment named and findable  

That’s the product we’re building toward.
