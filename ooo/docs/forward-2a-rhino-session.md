# ORWD 2A — Rhino session script

**Sub-stage:** 2A Branch — New explore from main Now; main untouched.

**Prerequisite:** Echo G1 — Connect, History, Land working. **ORWD Setup** (`ORWDSetup-v*.cmd` from `/echo` Step 2).

Related: [forward-mvp-sub-stages.md](forward-mvp-sub-stages.md) · [echo-vs-forward.md](echo-vs-forward.md) · [orwd-cad-suggestions.md](orwd-cad-suggestions.md)

---

## Pass criteria

| # | Action | Pass when |
|---|--------|-----------|
| 1 | Echo Setup → `OooConnect` | Vault linked, History grows |
| 2 | ORWD Setup → confirm `~/.esi/orwd-setup.json` | `OOO_FORWARD=1` |
| 3 | Model ≥3 edits on main | Moments on `tl_main` |
| 4 | **New explore** (panel or `OooNewExplore`) | `tl_explore_*` created; doc at main Now |
| 5 | Edit on explore (move geometry) | Record on explore timeline only |
| 6 | **Return to main** | Main exact — matches step 3 |
| 7 | Branch dropdown → re-select explore | Explore edits preserved |
| 8 | `GET /api/projects/{id}/orwd/suggest?tool=rhino` | CAD candidates cite `evidence_record_ids`; preview only |
| 9 | History panel **CAD next moves** | Shows structured next moves (not applied) |

---

## Commands

```
OooConnect
OooNewExplore
OooReturnToMain
```

ORWD Setup sets `OOO_MVP1B=1` (Echo Land) and `OOO_FORWARD=1`. Disable explore with `OOO_FORWARD=0`.

---

## Fail → suspend

- Main doc changes when editing explore without Land
- Return to main drifts from pre-explore state
- Explore records land on `tl_main`
