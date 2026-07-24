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
