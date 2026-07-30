# Vault folder download + GitHub-like Seal sync (plan)

Product law: a shared vault collaborator can Download / Open sheets.
Product law: Rhino command line stays quiet while designing (backend mirror work is silent).

## Goals

1. **Download vault** (Desk + web) yields a **folder container** with every tip sheet inside the vault (not one orphan `.3dm`).
2. **Local folder ↔ cloud vault** stay linked like GitHub: Seal on Desk/web/Rhino updates the shared vault; local folder picks up tip sheets; adding a sheet locally and Sealing publishes it.

## What exists today (building blocks)

| Piece | Status |
|---|---|
| Single tip Download / Open | Works (Desk + web); collaborators fixed |
| Vault-bind sidecar (`.ooo.json`) | Works beside tip CAD |
| Desk “link folder” + GOS Pull vault | Partial: materializes tips into a linked folder |
| Rhino OooConnect + Seal tip CAD | Works; tip mirror quiet in Echo 1.5.99 |
| Full vault zip / clone package | Missing as a first-class Download Vault action |
| Watch local folder → auto Seal | Missing (Seal stays explicit) |

## Non-goals (v1)

- Silent auto-Seal on every file save (too dangerous; Seal stays intentional).
- Bidirectional merge of conflicting geometry (last Seal wins; conflict UI later).
- Replacing Rhino Save with cloud Save.

## Design (v1)

### A. Vault package (folder container)

**Shape**

```
BAN/
  .ooo/
    vault.json          # vault_id, esi_project_id, title
    sheets.json         # sheet id → relative path, tip state id, sha256
  sheets/
    BAN.3dm             # tip CAD per sheet (stable names)
    DETAIL.3dm
  README.md             # short “how to OooConnect / Seal”
```

**APIs**

- `GET /api/projects/[id]/vault-package` → zip (or Desk writes folder via IPC).
- Auth: any vault member (`canReadProject`).
- Contents: tip CAD for each sheet on main (reuse tip-cad pointer + GOS tips list).

**Surfaces**

- Web Chronicle / vault page: **Download vault**.
- Desk vault menu: **Download vault** → pick destination folder (or use linked folder).

### B. Link (GitHub remote)

Desk already links a folder. Harden:

1. After Download vault or Link folder, write `.ooo/vault.json` + bind.
2. Desk shows linked path under vault; Rhino OooConnect reads bind / opens sheet from folder.
3. Never rename vault title from `.3dm` stem on reconnect (Echo 1.5.99 + server guard).

### C. Sync loop (Seal = push)

| Action | Effect |
|---|---|
| Seal in Rhino / Desk / web | Tip CAD + still → Chronicle; update tip pointer |
| Desk idle / Refresh | Pull tip sheets into linked folder (overwrite tip files; keep local unsaved copies aside) |
| Add new `.3dm` in linked folder + Seal | New sheet on vault; appears on web/Desk/peers |

Conflict rule v1: tip file on disk with same name is replaced when pulling a newer tip (sha differs). Show status: `Pulled 2 sheets · BAN.3dm updated`.

### D. Quiet Rhino (already LAW)

Backend tip/viewport mirror: `OooLog.Debug` only.
User-facing Seal outcome: one `Chronicle ready` / package failed line.
NewSheet: no `Recovered · …` crash soft-seal.

## Rollout order

1. **Echo 1.5.99** — quiet command line; no Recovered on NewSheet; vault title sync stable *(this change)*.
2. **Vault package API + Desk Download vault** — folder/zip with all tip sheets + `.ooo` bind.
3. **Desk pull-into-linked-folder** — Refresh / post-Seal pull for collaborators (GitHub pull).
4. **Web Download vault** — same package.
5. **Conflict / status UX** — clear Desk status when pull overwrites; never freeze Rhino.

## Acceptance

- Collaborator Download vault → folder opens with every tip sheet + bind.
- Rename vault on Desk → Rhino dropdown shows same name after refresh (not filename).
- NewSheet on existing vault → empty Seals (no Recovered row).
- Seal → no tip/viewport spam in Rhino command history; designing stays fluid.
- Seal on laptop A → laptop B Desk Refresh updates linked folder tip files.

---

## Same sheet on another computer (think)

**Goal:** open the *same* sheet on PC B, stay on the *same* vault, see Seals/History, keep designing without surprise Land.

### Mental model (GitHub analogy)

| GitHub | Echo / OOO |
|---|---|
| Repo | **Vault** (BAN) |
| File in repo | **Sheet** (one `.3dm`) |
| Commit / push | **Seal** (named tip + file + still) |
| Clone / pull | Download tip or **Download vault** folder + OooConnect |
| Working tree | Your open Rhino canvas (never auto-replaced) |
| Checkout | **Land** (explicit only) |

### Happy path today (same sheet, PC B)

1. PC A: OooConnect → edit → **Seal** → wait for Chronicle ready.
2. PC B: Chronicle / Desk → **Download exact** or **Open in CAD** (gets `.3dm` + vault bind `.ooo.json`).
3. PC B: open that file → **OooConnect** (bind forces same vault).
4. History / Seals sync both ways. Canvas only changes when you **Land**.

**Save** mirrors tip CAD in the background (unlocks Download) but is not the named Chronicle package. **Seal** is the intentional publish.

### Gaps to close (this plan)

- One-click **Download vault** folder (all sheets + bind) instead of tip-by-tip.
- Desk **Refresh / pull** into linked folder after peer Seal (GitHub pull).
- Clear chrome: “On vault BAN · sheet LAND.3dm · tip v11” so PC B knows it connected.

---

## Share with people without fucking with main (think)

**Goal:** see their work on Chronicle and in Rhino; main tip only moves when an owner/maintainer means it.

### Roles (already)

| Role | See / Download | Seal on a branch | Write **main** | Promote / Zip to main |
|---|---|---|---|---|
| owner / maintainer | yes | yes | yes | yes |
| contributor | yes | yes | **no** | **no** |
| reviewer / viewer | yes | no | no | no |

### How you see their work

1. **Chronicle (web/Desk)** — branch tabs + sheet filter; their Seals/moments on *their* timeline; Download their tip without switching your canvas.
2. **Rhino History** — Peek their branch tip (look) or Land it (explicit travel).
3. **Mist live** — join session: observe, or mutate (max 2). Live is ephemeral; Checkpoint/Seal makes it durable. Contributors Checkpoint to a **personal branch**, not main.

### What protects main

1. Contributors **cannot** write `tl_main` or Promote.
2. Peer Seals land on **their branch / Knife sheet**, not silent overwrite of your Working canvas.
3. **Never auto-Land** when someone else Seals (geometry hard lock).
4. Concurrent tip race → Core may fork (work kept); no silent squash onto main.
5. Knife = new window/sheet in same vault (soft link) until Zip; Fork = new vault.

### Chronicle picture (target clarity)

```
Vault BAN
├── main          ← owner/maintainer tip (protected)
│     sheet BAN.3dm   Seals v01…v11
├── @alex/branch  ← collaborator work (visible, downloadable)
│     sheet BAN.3dm   their Seals
└── knife/…       ← optional explore sheets (Zip = marry back)
```

UI must always show: **which vault · which sheet · which branch · whether you can write main**.

### Product rules (lock these)

1. Same sheet other PC = same vault bind + Seal/pull; Land is never automatic.
2. Share = invite role; everyone who can collaborate can Download/Open sheets.
3. Seeing their work ≠ putting it on main; Promote/Zip is explicit and role-gated.
4. Quiet Rhino command line while designing (backend mirror stays silent).

---

## Edge cases we must not miss (think before build)

### Already handled (keep)

| # | Case | Rule |
|---|---|---|
| H1 | Dual laptop Seal → Download → OooConnect | Same vault via bind |
| P0c | tryesi vs esi-test Core | Refuse wrong host |
| P0d | Tip on EndCommand | Forbidden (zero-lag) |
| P0e | Concurrent Mist Seals | No auto-Land mid-command |
| P1c | Save-As | New vault; do not inherit |
| P1e | Viewer Download | Read ok; Seal denied |
| Empty tip | byte_size 0 | Never Download/Open blank file |
| Shared Download | getStateByIdForMember | All collaborators |

### Unthought / sharp (lock for v1)

| # | Case | Decision for v1 |
|---|---|---|
| E1 | **Pull while Rhino has `.3dm` open** (Windows lock) | Skip that file; status `Skipped LAND.3dm (open in Rhino)`. Never crash Desk. |
| E2 | **Local dirty edits not Sealed** | Before overwrite: if local mtime/sha newer than tip and user did not confirm, write `name.cloud.3dm` beside it OR skip with `Local edits kept`. Default: **skip overwrite when local differs and is newer**; offer “Take cloud tip” button. |
| E3 | **Two PCs Seal same sheet** | Last tip wins on Esi tip pointer; Core may fork. Pull shows newer tip. No silent Land on either PC. |
| E4 | **Contributor Seal updates tip pointer** | Known hole: tip-cad POST allows contributor and updates project tip. v1 package pulls **main lane tips** (GOS) + tip-cad; later: tip pointer should be main-only or branch-scoped. Document in UI: Chronicle Download tip = latest Echo tip file, not always Core `tl_main`. |
| E5 | **Download vault = which lane?** | **main only** in v1. Branch tips = separate “Download branch” later. |
| E6 | **Filename collisions** (`Untitled.3dm` ×2) | Dedupe with `Untitled.3dm`, `Untitled__2.3dm` in package; record map in `sheets.json`. |
| E7 | **Empty vault / no tips** | Folder with `.ooo/vault.json` + README only; status explains Seal once first. |
| E8 | **Huge sheets / many sheets** | No giant zip through serverless. **Manifest + per-file signed URLs**; Desk writes files. Cap soft warning >20 sheets or >500 MB total. |
| E9 | **Partial failure** | Continue other sheets; report `Pulled 3 · failed 1 (DETAIL.3dm)`. |
| E10 | **Linked folder is a different vault** | Refuse pull/download-into if `.ooo/vault.json` vault_id ≠ selected vault. |
| E11 | **Download into OneDrive/Dropbox** | Allow but status note: cloud folder sync can fight pulls. |
| E12 | **Fork vault package** | Bind must be **fork** `proj_…` + `fork_rebind`, never parent. |
| E13 | **Revoked collaborator** | API 404; local folder remains; OooConnect fails clear. |
| E14 | **Sheet deleted on cloud** | v1 pull never deletes local orphans (safer). |
| E15 | **Mist live during pull** | Disk update only; never Land canvas. |
| E16 | **Knife soft-child sheets** | Excluded from main package v1. |
| E17 | **Missing CAS blob** | Skip sheet; error in report; do not write 0-byte file. |
| E18 | **Bad vault title for folder name** | Sanitize to safe folder name (`BAN`, not `BAN/../x`). |
| E19 | **Second Download vault** | If target already linked to same vault → update tips (pull). If empty folder → write package. If other vault → refuse. |
| E20 | **Offline** | Fail clear; no fake success. |
| E21 | **Promote main while peer open** | Peer canvas unchanged until they Land/Pull; status on next Connect/Refresh. |
| E22 | **Web Download vault on mobile** | Manifest zip best-effort; prefer Desk for large vaults. |

### Safe pull algorithm (Desk)

```
assert linked folder vault_id == active vault
for each tip sheet:
  if cloud bytes empty → skip (E17)
  if local missing → write tip + bind
  if local open/locked → skip (E1)
  if local sha == cloud sha → skip (already current)
  if local newer/different → skip + list under “Kept local” (E2)
  else → overwrite tip + refresh bind
write/update .ooo/vault.json + sheets.json
never Land Rhino
```

### Build scope v1 (after this think)

1. `GET /api/projects/[id]/vault-package` → JSON manifest (bind + sheets + signed URLs), not a fat zip.
2. Desk **Download vault** → pick/use folder, write package via manifest.
3. Desk **Pull vault tips** (Refresh) → safe pull algorithm into linked folder.
4. Web **Download vault** → same manifest; browser downloads files sequentially (or small zip later).
5. Status copy always names vault · sheet count · skipped/failed.
