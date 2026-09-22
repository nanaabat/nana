# Vault entry paths

> **Read first:** [`vault-readiness.md`](vault-readiness.md). Complete Phase 1 manual QA (Echo-only add) before using Phase 2 paths below.

How a project enters ESI as a **Vault**, and how **Sheets** bind with optional **Threads**.

Canonical model: [`vault-core-model.md`](vault-core-model.md)

## Phases

| Phase | What | When |
|-------|------|------|
| **1** | Vault works via Echo (save, connect, Seal, Chronicle, TEROS) | **Now** — manual test on esi-test |
| **2** | All other add/join paths in this doc | After Phase 1 sign-off |

Today, **adding a sheet to a vault happens through Echo** (Rhino save + OooConnect + Seal). Other paths are documented for later; do not rely on them until Phase 1 passes.

---

## Create a new Vault

| Path | Surface | API / action | Gets `canonical_vault_id` |
|------|---------|--------------|---------------------------|
| **Web New vault** | `/projects/new` | `POST /api/projects` | Yes (auto `proj_*` on create) |
| **Workspace grid** | Vault quick grid | Same as web new | Yes |
| **Rhino OooConnect first** | Echo / Rhino | `POST /api/ooo/projects/link` | Yes (`vault_id` from Core) |
| **Fork** | Explore / Chronicle | `POST /api/projects/[id]/fork` | Yes (child `proj_*`) |
| **II.I CAD attach** | II.I composer | `POST /api/ii1/cad-attach` `action: create_vault` | Yes |
| **II.I moment** | Process post | `POST /api/moments` `create_cad_vault=1` | Yes |
| **Desktop / GOS CLI** | Desk | Open or link existing vault id | Uses vault created above |

Every new vault receives:

- `projects.id` (internal UUID)
- `canonical_vault_id` / `ooo_vault_links.vault_id` (`proj_*`)

---

## Join an existing Vault (not create)

| Path | What happens |
|------|----------------|
| **Collaborator invite** | `project_collaborators` row |
| **Clone package** | Same `vault_id`, local working tree |
| **Folder bind (Path D)** | Local `.gos` / `.ooo` binds to vault |
| **OooConnect rejoin** | Rhino uses existing `proj_*` |
| **Zip rejoin** | Fork child proposes merge to parent |

---

## Add a Sheet to a Vault

A **Sheet** is a tracked thing that evolves (CAD file, code repo, media, etc.).

### Echo / Rhino (geometry)

1. **Knife** or save a new file in the vault
2. Optional: register sheet with thread **before** first Seal:

```http
POST /api/projects/{project_id}/sheets
{
  "sheet_key": "Midsole.3dm",
  "thread_title": "Cushioning"
}
```

Or attach to existing thread:

```http
POST /api/projects/{project_id}/sheets
{
  "sheet_key": "FoamSpec.pdf",
  "thread_id": "uuid-of-vault-thread"
}
```

Or no thread (valid):

```http
POST /api/projects/{project_id}/sheets
{
  "sheet_key": "Upper.3dm"
}
```

3. **Seal** on the sheet (`POST /api/gos/seal`). On the **first main-lane Seal** for a new sheet, you may pass the same thread fields:

```json
{
  "sheet_key": "Midsole.3dm",
  "label": "Foam v2",
  "thread_title": "Cushioning"
}
```

Thread attach on Seal applies only when the sheet row did not exist yet.

### Code (TEROS + git)

```http
POST /api/projects/{project_id}/sheets/code
{
  "sheet_key": "firmware",
  "commit_sha": "abc123...",
  "git_remote_url": "https://...",
  "branch": "main"
}
```

Optional `thread_id` / `thread_title` on a future revision of this route.

---

## Optional Vault Thread (Echo)

**Thread is optional.** Sheets do not require a Thread.

| Input | Behavior |
|-------|----------|
| *(omit thread fields)* | Sheet only, no Thread |
| `thread_title` | Create Thread, attach Sheet |
| `thread_id` | Attach Sheet to existing Thread |
| `attach_thread: false` | Force no Thread even if title present |

**Not** Crit Line or Vault Line. See `lib/vault/sheet-thread.ts`.

List threads: `GET /api/projects/{id}/threads`  
List sheets + threads: `GET /api/projects/{id}/sheets`

Echo connect manifest includes `echo_sheet_bind` contract:  
`GET /api/projects/{id}/ooo/connect`

---

## Local folder paths (Desk)

| Path | Meaning |
|------|---------|
| **A** | Rhino saved doc + OooConnect |
| **B** | Create vault from folder (title = folder name) |
| **C** | Clone into empty directory |
| **D** | Bind folder to existing vault |

---

## Identity cheat sheet

| Field | Use |
|-------|-----|
| `canonical_vault_id` / `vault_id` | Rhino, Echo, Core, Desk, Chronicle |
| `project_id` | Web URLs, `gos_moments.vault_id` FK |
| `sheet_key` | Filename or repo name within vault |
| `vault_sheets.id` | Thread attachment, explicit Current |

---

## After entry

```
Seal → Office Hours → Checks → Crit → Fold → Pinup
```

Chronicle scrubs visual history. Line carries text (Vault Line, Crit Line).

---

## Dood ↔ Esi playbook (Rhino)

Product rule: **one vault, many sheets.** Seals live on a sheet; Chronicle on the web shows the vault (optionally filtered by sheet). Pick an existing vault in the dropdown when you mean to join; Connect with no bind may mint a new vault even if Esi already has others.

**Locked surface (1.8.35):** Connect · Seals · Moments · push to cloud via **OOO**. Knife / Explore / Fork / Zip are off until Seals+Moments are solid (`OOO_ECHO_BRANCH=1` to re-enable).

Local library (1.8.32+): `Documents\Dood\<VaultName>\` with `.tv/vault.json`. Folder name = vault name (never bare `"Vault"`).

### A. Create a new vault on Dood (Rhino-first)

| Step | What happens |
|------|----------------|
| 1 | **Ooo** (or History → New vault) creates Core `proj_*` + local `Documents\Dood\<Name>\` + pending checkout |
| 2 | **Connect** joins that pending id (does **not** mint a second vault) |
| 3 | Model → **Seal** (Save not required for Seal/moments) |
| 4 | Open the **same vault name** on tryesi Studio / Time Machine |

**Edge cases**

- Unsaved sheet after Ooo: Connect still joins; Save As into the Dood folder when you want a sheet file beside the vault.
- Pressing Connect with **no** Ooo and **no** local bind → mints `Work {MMM d Hmm}` (allowed even when Esi already has other vaults — pick the dropdown to join an old one instead).

### B. Create a new vault on Esi (web-first)

| Step | What happens |
|------|----------------|
| 1 | tryesi.com → New vault (gets `proj_*` + `ooo_vault_links`) |
| 2 | In Rhino Dood: vault list shows that title (from `linked_vaults`) |
| 3 | **Pick** that vault in the dropdown → NewSheet / ExistingSheet (1.8.35+: Connect alone does not auto-join when several vaults exist) |
| 4 | Seal → appears on that vault’s Chronicle |

**Edge cases**

- Several named vaults (e.g. LAD + PLUS) → pick in the vault dropdown to join; bare Connect mints a new vault.
- Only Untitled / `Work …` orphans on Esi → still pick if you mean an old one; Connect may mint otherwise.
- **Pre-1.8.35:** Connect refused to mint when Esi already had vaults (“will not invent a second vault”). That block is removed — pick to join, Connect to create.

### C. Connect to an old vault on Dood

| Intent | How |
|--------|-----|
| Same file, continue work | Open the `.3dm` that already has `.tv/<file>.json` (or folder `.tv/vault.json`) → **Connect** → rejoins that `proj_*` |
| Pick vault by name | Vault dropdown → choose vault → **NewSheet** or **ExistingSheet** |
| Existing sheet file | **ExistingSheet** → opens that `.3dm` in a **new** Rhino (this canvas unchanged) |
| New sheet in old vault | **NewSheet** → this canvas binds as a **new** sheet under the same vault |

### D. New sheet vs continuation of sheet

| | **Continuation** (same sheet) | **New sheet** (same vault) |
|--|-------------------------------|----------------------------|
| How | Open prior `.3dm` / sidecar already bound; Connect without NewSheet | Vault pick → NewSheet, or fresh vault mint |
| History in Dood | **Yes** — Seals/Moments for **this** sheet | **Empty** for this canvas (other sheets’ history stays on those sheets) |
| Seal after Connect | New Seals append on this sheet | First Seals start this sheet’s timeline |
| Esi Chronicle | Same vault; seals tagged with this `sheet_key` | Same vault; new `sheet_key` (filename or `unsaved:…` until Save) |
| Both sides | Seal → Dood Seals list **and** Esi Chronicle for that vault | Same |

**Continuation checklist (history + seals on both Dood and Esi)**

1. Vault name in Dood matches the vault open on Studio.
2. Sheet is the **same** file (or same registered sheet key), not an accidental NewSheet.
3. Host matches (tryesi vs esi-test).
4. Connected (Esi link succeeded — not a soft Connected lie).

### E. Edge-case matrix

| Situation | Expected behavior |
|-----------|-------------------|
| Create on Esi, Connect on Untitled | Pick named vault in dropdown to join; bare Connect may mint new |
| Create on Dood (Ooo), Connect | Join pending; same name on web after LinkVault |
| Connect while already on wrong `Work …` vault | Pick correct vault in dropdown → NewSheet or open ExistingSheet |
| Two Rhino windows, same vault, different sheets | Each sheet has its own Seals; Chronicle is vault-wide |
| Save As copy of a live `.3dm` | New vault (does not steal the original’s bind) |
| Unsaved / “This sheet (unsaved / new)” | Does **not** block Seal or moment sync; named sheet registration waits until Save. Cloud tip CAD exports on Idle. Chronicle outbox + stills **must** LinkVault under device lease (Dood 1.8.42+). Seal/moments APIs use studio CAD actor (1.8.43+) |
| Seal with empty Name | Defaults to time (`h:mm tt`); still syncs |
| Looking at past (Land highlighted) | Seal still seals **Working tip** after clearing scrub |
| Lease / sign-in expired | Local Seal may succeed; Esi mirror no-ops until Connect/auth again — check command line |
| Dual laptop | Same `proj_*` / Chronicle; Connect uses LinkVault + tip CAD |
| Knife / explore / Fork | Off for now — Seals + Moments first |
| Dual laptop | Same `proj_*` / Chronicle; Connect uses LinkVault + tip CAD |
| Auth/lease dropped | Local Seal may succeed; OOO push to Esi skips until Connect/auth again — check command line |

### F. Do / don’t

| Do | Don’t |
|----|--------|
| Create vault once (Dood **or** Esi), then join that id when continuing | Assume bare Connect always finds the web vault you meant — pick it in the list |
| Open Studio on the **same vault name** as Dood’s dropdown | Scrub LAD on web while Dood is on `Work Sep 21 …` |
| Use **ExistingSheet** to continue a file’s history | Use **NewSheet** when you meant to continue the same `.3dm` |
| `du` / re-download after DoodSetup version bumps | Assume “Connected.” alone proves Esi Chronicle will update |

Version notes: Connect may mint even when Esi has vaults → **1.8.35**; join-Esi PreferLinked (1.8.34, relaxed); Dood library + Seal without Save → **1.8.32**; pending Ooo join → **1.8.6**; lease-only chronicle outbox + still LinkVault → **1.8.42**.
