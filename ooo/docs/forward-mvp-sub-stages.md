# ORWD MVP Sub-Stages — Pattern Intelligence + Forward Travel

ORWD is the second OOO time model. It travels **present → future**, but every proposal is grounded in **past + present** — the design history Echo already captured on the same vault.

**Bundled with Echo** — one subscription, one `/echo` product surface. ORWD includes Echo (backward travel + chronicle).

Related: [forward-2a-rhino-session.md](forward-2a-rhino-session.md) · [echo-vs-forward.md](echo-vs-forward.md) · [orwd-cad-suggestions.md](orwd-cad-suggestions.md) · [echo-host-contract.md](echo-host-contract.md) · [mvp1-sub-stages.md](mvp1-sub-stages.md)

---

## Prerequisite

**Rhino G1 pass** — Echo is `ship` on Rhino. ORWD does not start until Echo memory exists on a live vault.

```
G0 Platform  →  G1 Echo Rhino (ship)  →  G2 ORWD Rhino  →  esi-test  →  main
```

---

## Echo foundations ORWD needs

| Echo (1A–1F) | ORWD consumes |
|--------------|---------------|
| Capture + History labels | Pattern + suggest evidence (any CAD host) |
| `change_summary` + ToolRef on chronicle | CAD-shaped next-move tokens (v1) |
| Land gate | Same gate on explore branches |
| Chronicle sync to Esi | `/api/projects/{id}/orwd/suggest` |
| Branch metadata | Explore vs main timelines |

---

## Sub-stages (build order)

| Sub | Ship | Test |
|-----|------|------|
| **2A Branch** | New explore / Return to main | Main untouched after explore edits |
| **2B Explore** | Scrub explore branch | Main doc never changes |
| **2C Land** | Land on branch checkpoint | Same Jump primitive as Echo |
| **2D Patterns** | Summary from chronicle | Matches human reading of history |
| **2E Suggest** | Candidates + `record_id` evidence | Preview only — no auto-apply |
| **2F Trust** | G2 gate → esi-test | Full stance + accept/reject |

**Current build:** 2A Rhino + Echo chronicle metadata + 2E suggest with **v0 bigram** and **v1 change-summary** CAD learning (`docs/ooo-orwd-pattern-learning.md` in Esi · [orwd-cad-suggestions.md](orwd-cad-suggestions.md)).

---

## Bundle

| Item | Value |
|------|-------|
| ORWD bundle | `OOO-ORWD-r0` |
| Echo bundle | `OOO-ECHO-r1` |
| Pair | `OOO-ECHO-r1` + `OOO-ORWD-r0` |
| Setup | EchoSetup + ORWDSetup on `/echo` |
