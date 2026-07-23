# Dual-laptop + Fork edge cases (acceptance)

Never use em dashes in product copy. This matrix is for Ops / agent QA after Echo tip Download and Fork Explore.

## Happy paths

| # | Flow | Pass |
|---|---|---|
| H1 | Laptop A Seal → `Chronicle ready` → Download → Laptop B open tip → OooConnect → same vault | History rows + new Seals sync both ways |
| H2 | Explore Fork → Download on fork vault → open tip + `.ooo.json` → OooConnect → **fork** vault (not parent) | Child `proj_…` in command line |
| H3 | Desk Open Exact on fork | Writes `.ooo/<file>.json` with `fork_rebind` and opens CAD |

## P0 must not regress

| # | Case | Expected |
|---|---|---|
| P0a | Tip missing embedded vault id | Tip upload stamps before mirror; Download still gets bind companion |
| P0b | Core missing vault, Esi linked | OooConnect recreates same Core shell (`esi_linked`) |
| P0c | tryesi vs esi-test Core mismatch | Message names hosts; refuse silent wrong Core |
| P0d | Tip / viewport / Write3dm on EndCommand | Forbidden (modeling zero-lag). Tip only Seal/Save/Connect Idle |
| P0e | Concurrent Mist Seals | Last tip wins on Esi; Core may fork timeline; do not Land mid-command |
| P0f | Auth refresh lock | OooConnect fails clear; retry after Echo Setup, not empty vault |

## P1

| # | Case | Expected |
|---|---|---|
| P1a | Untitled Seal tip | Idle export; Chronicle ready or package failed (file) |
| P1b | File OK / still fail | Explicit package failed (still); Download may still work |
| P1c | Save-As while original exists | New vault; do not inherit |
| P1d | Tip over 80 MB | Clear skip; GOS Desktop path |
| P1e | Viewer Download / cannot Seal | Read ok; tip-cad POST denied |
| P1f | Web fork without Rhino child id | Mint `proj_…`; never store Esi UUID as Core vault_id |

## Lag contract

- EndCommand: local journal only
- Seal: tip + still background; one user line `Chronicle ready`
- Connect / Download bind: Idle / user verb only

## Security

- Download tip: project read members
- tip-cad POST / Seal: contributor+
- Fork: tip gate when Echo-linked; foreign license accept
- Vault bind companion: same ACL as state download

## Surfaces + owners

| Surface | Bind source |
|---|---|
| Web Chronicle Download | CAD file + `format=vault-bind` companion |
| Desk Open Exact | `.ooo/<file>.json` from `vault_bind` |
| Rhino OooConnect | Sidecar / companion first, then embedded tip stamp |

## Related

- Seal naming / Enter-to-Seal keyboard UX: `seal-ux-edge-cases.md`
- P0 geometry freeze / wrong-sheet History: Echo 1.5.97
  - Mist tip never auto-Lands
  - Save never silent-binds folder vault
  - Sheet scope: never show another sheet's Seals as current
  - Land refuses mid-command; empty Core pull does not Purge canvas
