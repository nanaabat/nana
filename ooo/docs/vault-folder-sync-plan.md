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
