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
