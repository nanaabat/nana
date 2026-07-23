# ORWD = Cursor for geometry (all CAD)

**One line:** Cursor wraps code history and applies the next edit; ORWD wraps Echo history (or cold-starts solo) and rebuilds the next geometry move on an explore canvas **in any CAD host**.

**Rhino is the first wedge only.** Product scope is every CAD file / host that speaks the Echo + ToolRef contract (Rhino, Revit, Illustrator, …). Core and Esi never assume Rhino.

Related: [orwd-echo-ml-plan.md](orwd-echo-ml-plan.md) · [ooo-orwd-engine-architecture.md](ooo-orwd-engine-architecture.md) · [orwd-cad-suggestions.md](orwd-cad-suggestions.md) · [orwd-rhino-house-loop.md](orwd-rhino-house-loop.md) · [../new/esi/lib/ooo/cad-host.ts](../new/esi/lib/ooo/cad-host.ts)

---

## Product loop (host-agnostic)

```
Any CAD file on a vault
  → context (Echo chronicle | cold structural brief)
  → suggest (visual next candidates, filtered by ?tool=ToolRef)
  → human gate (click a row in that host’s UI)
  → apply (New explore if needed + Land / pull-configuration rebuild on that host canvas)
```

| Cursor | ORWD |
|--------|------|
| Repo / chat context | Echo chronicle training rows (optional when warm) |
| Inline next edit | Visual next explore candidate |
| Accept → buffer update | Click → explore branch + canvas rebuild |
| Never silent overwrite of main | Never auto-apply on main |
| VS Code / Cursor IDE first | Rhino first; same API for Revit, Illustrator, … |

**Solo ORWD** means the active product is ORWD (suggest + explore), not that history is invisible.

| | Solo ORWD | Echo + ORWD |
|--|-----------|-------------|
| Read Echo geometry history on the vault | **Yes** (chronicle is shared context) | Yes |
| Capture new Echo moments / Knife / Zip | No (add Echo for that) | Yes |
| Visual next + explore rebuild | Yes | Yes |
| Explicit brief | Strongly recommended when history is thin | Optional boost |

Like Cursor: you can open a repo without owning the git client. Solo ORWD still **looks at** geometry history that Echo (or any host) already wrote on the vault. Cold start only when the vault has no chronicle yet, then brief fills the gap.

**AI wrapper (this stage):** optional narrator only. Every landable candidate still carries `evidence_record_ids`. No LLM inventing geometry.

---

## Code architecture (three tiers)

```
┌─────────────────────────────────────────────────────────────┐
│  Tier 3 — CAD host wedges (thin clients)                    │
│  Rhino (shipping) · Revit · Illustrator · future hosts      │
│  Same loop: FetchOrwdSuggest(?tool=) → click → explore+Land │
└───────────────────────────────┬─────────────────────────────┘
                                │ GET /api/projects/{id}/orwd/suggest?tool={ToolRef}
┌───────────────────────────────▼─────────────────────────────┐
│  Tier 2 — ORWD on Esi (one brain for all CAD)               │
│  orwd-suggest · orwd-pattern-train · orwd-brief · maturity  │
│  ooo_orwd_* training store · tokens carry tool              │
└───────────────────────────────┬─────────────────────────────┘
                                │ chronicle frames + Core metadata
┌───────────────────────────────▼─────────────────────────────┐
│  Tier 1 — OOO engine (host-agnostic)                        │
│  Core records · geometry pool · chronicle · ToolRef         │
│  Never imports Rhino / Revit / Illustrator                  │
└─────────────────────────────────────────────────────────────┘
```

| Layer | Path | Role |
|-------|------|------|
| Shared ToolRef | `new/esi/lib/ooo/cad-host.ts` · `schemas/common.json` | `rhino` \| `revit` \| `illustrator` \| … |
| ORWD brain | `new/esi/lib/ooo/orwd-*.ts` | Train + rank visual next (per vault, tool-aware) |
| Suggest API | `GET …/orwd/suggest?tool=` | Same for every host |
| Rhino wedge | `ooo/connectors/ooo-for-rhino/` | First Cursor UI (HistoryPanel) |
| Revit wedge | `ooo/connectors/ooo-for-revit/` | Second Cursor UI (HistoryPanel + ExploreService) |
| Illustrator wedge | `ooo/connectors/ooo-for-adobe/illustrator-cep/` | Third Cursor UI (panel.js v1.5) |
| Shared apply planner | `new/esi/lib/ooo/orwd-host-apply.ts` | `planOrwdHostApply` for every host |
| Shared client | `Ooo.Client` (EsiPlatformClient) | Fetch suggest / brief; reusable across .NET hosts |

**Rule:** Tier 2+1 never special-case a host beyond `ToolRef`. New CAD = new Tier 3 wedge that implements capture + suggest UI + Land from `evidence_record_ids`.

---

## Apply contract (every host)

1. Call `GET …/orwd/suggest?tool={thisHost}` (and optional `scope`).
2. If session is on main, create explore from main Now (non-interactive name for suggest accept).
3. Stay on explore if already branched.
4. Pull configuration / Land from `evidence_record_ids[0]` onto the **host canvas** (`apply_as: explore_rebuild`).
5. Main tip stays untouched until that host’s Zip / Merge (Echo marriage tools).

`apply_as` values (API):

| Value | Host behavior |
|-------|----------------|
| `explore_rebuild` | Ensure explore + rebuild canvas from evidence |
| `explore_only` | New explore, no Land |
| `brief` | Capture intent only |
| `preview` | Land preview only (no explore commit) |

---

## Host roll-out

| Host | Status |
|------|--------|
| Rhino | First wedge (visual next + explore rebuild) |
| Revit | Second wedge (History panel visual next + explore) |
| Illustrator | Third wedge (CEP panel v1.5 visual next + explore) |
| Future CAD | ToolRef + connector + Land from Core |

Shared apply planner (Esi): `new/esi/lib/ooo/orwd-host-apply.ts` (`planOrwdHostApply`).

---

## Feature gates (per host model, same on every CAD)

| Capability | Solo Echo | Solo ORWD | Echo + ORWD |
|------------|-----------|-----------|-------------|
| Capture / Knife / Zip | yes | no | yes |
| Read vault Echo history for suggest | n/a | **yes** | yes |
| New explore / Return to main | yes | yes | yes |
| Visual next (suggest) | no | yes | yes |
| Click → canvas rebuild | n/a | yes | yes |
| Explicit brief (when history thin) | n/a | recommended | optional |

Rhino names today: `OooRhinoFeature.ExploreEnabled` / `ForwardEnabled`. Other hosts mirror the same capability bits from `host_models` / session.
