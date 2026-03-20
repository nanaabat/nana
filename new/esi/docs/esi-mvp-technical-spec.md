# Esi MVP â€” Technical Specification

**Product:** Esi â€“ the design time machine  
**Tagline:** Every world deserves memory.

This document defines the narrow build slice, data model, API endpoints, and flows. We start with **web-only manual commits** (no desktop sync client in Phase 1).

---

## 1. Build Phases

| Phase | Scope | Status |
|-------|--------|--------|
| **Phase 1** | Web-only manual commits. User uploads files in the browser, creates draft/commit states, views timeline. | âœ… Implemented |
| **Phase 2** | Desktop sync client (watch folders, manual commits from desktop, bubble sidecar). Same API. | **Not shipped from this repo** â€” see [esi-desktop-index.md](./esi-desktop-index.md) and [esi-desktop-contract.md](./esi-desktop-contract.md) |
| **Phase 3** | Two-person collaboration and branching (Plus/Pro). | â³ Planning |

### Desktop client features (Phase 2)

Reference behavior (client not built from this repository):

- Browser-based sign-in with secure token exchange
- Project pairing via web-generated codes
- Folder watching with SHA-256 change detection
- Manual commits from desktop UI
- bubble sidecar (floating widget for quick commits and project notes)
- Auto-updates with time-machine version codenames (Moment, Echo, Trace, etc.)
- Single instance lock (only one app/bubble at a time)

See **[esi-desktop-index.md](./esi-desktop-index.md)** â†’ **`esi-desktop-contract.md`** Â· **`esi-desktop-operations.md`**.

---

## 2. Core Concepts (for full product)

- **Draft state** â€“ Automatically created by the sync client when a file changes (Phase 2). Created quietly.
- **Commit state** â€“ Intentionally created by the user. Marks a milestone. Requires `commit_message`.
- **Timeline** â€“ Ordered history of states. Drafts can be grouped into â€œstacksâ€ under commits for a clean view.

For **Phase 1**, we only have **manual commits** created from the web app (and optionally â€œdraftâ€ type for future parity; in practice Phase 1 may only create commits from the UI).

---

## 3. Supported Files (MVP)

Whitelist only:

- `.3dm` (Rhino)
- `.ai` (Illustrator)
- `.psd` (Photoshop)
- `.indd` (InDesign)
- `.pdf`, `.png`, `.jpg`

Other file extensions are rejected. Temp files (e.g. `*.tmp`, `*Autosave*`) should not be uploadable.

---

## 4. Project structure

**Planning overview (project â†” platform):** see **`docs/esi-mvp-how-projects-work-on-the-platform.md`**.

Each **Project** contains:

- **States** (drafts + commits)
- **Files** (via `state_files`)
- **Share links** (later)

For MVP, each state has **one primary source file** and may optionally include **preview artifacts** (PNG/PDF/images) under the same state for compare/viewer UX. The primary file remains the authoritative restore source.

**UX and fields for creating a project** (General / Configuration, license, design README, public path as `owner_slug` / `slug`): see **`docs/esi-mvp-project-initialization.md`** â€” spec before code.

**After create:** how users connect local/design work to the project (GitHub-style â€œlink repo,â€ phased: copy link â†’ web upload â†’ desktop sync): **`docs/esi-mvp-connect-work-after-create.md`**.

**Project page timeline + security/sync safeguards:** **`docs/esi-mvp-project-timeline-security-and-sync.md`**.

---

## 5. Database Schema (Postgres)

### 5.1 `projects`

| Column        | Type         | Notes                          |
|---------------|--------------|---------------------------------|
| `id`          | uuid         | PK                              |
| `owner_id`    | uuid         | FK â†’ users                      |
| `title`       | text         |                                 |
| `description` | text         | nullable                        |
| `visibility`  | text         | `'private' \| 'unlisted' \| 'public'` |
| `created_at`  | timestamptz  | default now()                   |
| `updated_at`  | timestamptz  | default now()                   |

### 5.2 `states`

| Column            | Type         | Notes                                      |
|-------------------|--------------|--------------------------------------------|
| `id`              | uuid         | PK                                         |
| `project_id`      | uuid         | FK â†’ projects                              |
| `created_by`      | uuid         | FK â†’ users                                 |
| `created_at`      | timestamptz  | default now()                              |
| `state_type`      | text         | `'draft' \| 'commit'`                       |
| `commit_message`  | text         | nullable; required when state_type=commit  |
| `parent_state_id` | uuid         | nullable; previous state in timeline        |
| `current`         | boolean      | default false; one true per project         |
| `source`          | text         | `'sync_client' \| 'web_manual' \| 'api_rhino' \| 'api_other'` |

### 5.3 `state_files`

| Column             | Type        | Notes                |
|--------------------|-------------|----------------------|
| `id`               | uuid        | PK                   |
| `state_id`         | uuid        | FK â†’ states          |
| `storage_path`     | text        | path in bucket       |
| `original_filename`| text        |                      |
| `file_size_bytes`  | bigint      |                      |
| `sha256`           | text        | for dedupe/change    |
| `mime_type`        | text        |                      |
| `artifact_role`    | text        | `'primary' \| 'preview'` (planned) |
| `created_at`       | timestamptz | default now()        |

### 5.4 `user_devices` (optional; for Phase 2 sync)

| Column       | Type        | Notes           |
|--------------|-------------|-----------------|
| `id`         | uuid        | PK              |
| `user_id`    | uuid        | FK â†’ users      |
| `device_name`| text        | e.g. "Studio PC"|
| `created_at` | timestamptz | default now()   |

---

## 6. API Endpoints

**Detailed workflows, pseudocode, failure handling, smoothness rules:** `docs/esi-mvp-workflows-and-algorithms-detailed-plan.md`.

**Project timeline IA, restore semantics, file-package decision, and sync/security safeguards:** `docs/esi-mvp-project-timeline-security-and-sync.md`.

All endpoints assume authenticated user (e.g. Supabase Auth). Authorization: user must own the project (or be collaborator in Phase 3).

### 6.1 Projects

**`POST /api/projects`** â€“ Create project

- **Body:** `{ "title": string, "description"?: string }`
- **Checks:** User logged in; project count within plan limit.
- **Response:** `{ "project": { "id", "title", "description", "visibility", "created_at" } }`

**`GET /api/projects`** â€“ List projects

- **Response:** Array of `{ id, title, visibility, last_state_at, state_count, storage_bytes }`

---

### 6.2 State lifecycle (start â†’ upload â†’ finish)

Used by both web app and (later) sync client.

**`POST /api/state/start`** â€“ Reserve a state and get upload URL

- **Body:**
  - `project_id` (uuid)
  - `state_type`: `"draft"` | `"commit"`
  - `commit_message`: string or null (required if state_type is commit)
  - `original_filename`: string
  - `mime_type`: string
  - `file_size_bytes`: number
  - `sha256`: string (hex)
  - `source`: `"sync_client"` | `"web_manual"` | `"api_rhino"` | `"api_other"`

- **Server:**
  - Validate plan limits (project exists, file size within plan, state count).
  - Optional: if state_type is draft and sha256 equals last stateâ€™s file hash, return â€œno changeâ€ and skip creating state.
  - Insert row in `states` and row in `state_files`.
  - Generate signed upload URL for storage (e.g. Supabase Storage).

- **Response:**
  - `state_id`, `file_id`, `upload_url`, `storage_path`

**Upload:** Client uploads file with `PUT` to `upload_url` (storage provider).

**`POST /api/state/finish`** â€“ Mark upload complete and set current state

- **Body:** `{ "state_id": uuid, "file_id": uuid }`
- **Server:**
  - Verify file exists in storage (optional).
  - Mark state as complete.
  - Set all other states in project to `current = false`; set this state to `current = true`.
- **Response:** `{ "ok": true }`

---

### 6.3 Timeline (read)

**`GET /api/projects/:projectId/states`** â€“ List states for timeline

- **Query:** `state_type?`, `limit`, `cursor` (pagination)
- **Response:** Ordered list of states with grouping info, e.g.:
  - `id`, `created_at`, `state_type`, `commit_message`, `current`
  - `draft_count_after` (number of drafts between this commit and the next) for UI â€œ12 draftsâ€ collapse.

**`GET /api/states/:stateId`** â€“ State detail + download URL

- **Response:**
  - State metadata (type, message, time, creator, current).
  - File metadata (original_filename, size, sha256).
  - Signed download URL for the file.

---

### 6.4 Restore

**`POST /api/states/:stateId/restore`**

- **Body:** `{}`
- **Server:**
  - Ensure user owns project.
  - Set all states in project `current = false`; set this state `current = true`.
  - (Later: optional â€œcreate new commit that restores from Xâ€ for full Git-style.)
- **Response:** `{ "ok": true }`

---

## 7. Flows in Plain Language

### 7.1 Phase 1: Web-only manual commit

1. User signs in, opens a project, clicks **â€œCreate commitâ€** (or â€œCreate stateâ€).
2. User selects a file from their machine (e.g. `tower.3dm`).
3. Client computes `sha256` and file size (or sends filename/size and server accepts; hash can be optional for Phase 1).
4. User enters a commit message (e.g. â€œFinal massing for pin-upâ€).
5. Client calls `POST /api/state/start` with `state_type: "commit"`, `source: "web_manual"`, message, filename, size, (hash).
6. Server creates state row and file row, returns `upload_url` and `storage_path`.
7. Client uploads file to `upload_url`, then calls `POST /api/state/finish` with `state_id` and `file_id`.
8. Server marks state complete and sets it as `current`.
9. Timeline refreshes; new commit appears.

### 7.2 Phase 2 (later): Auto-draft from sync client

1. User saves `tower.3dm` on disk.
2. Sync client detects change, waits 15s debounce, then hashes file.
3. Client calls `POST /api/state/start` with `state_type: "draft"`, `source: "sync_client"`, hash, size, filename.
4. If server says â€œno changeâ€ (same hash as last state), client does nothing.
5. Otherwise, client uploads to `upload_url`, then `POST /api/state/finish`.
6. Timeline shows new draft in collapsed stack under last commit.

---

## 8. What We Build First (Phase 1 Checklist)

- [ ] Next.js app with auth (e.g. Supabase: Google + email).
- [ ] DB: `projects`, `states`, `state_files` tables and RLS.
- [ ] Storage bucket and signed upload/download URLs.
- [ ] `POST /api/projects`, `GET /api/projects`.
- [ ] `POST /api/state/start`, `POST /api/state/finish`.
- [ ] `GET /api/projects/:projectId/states`, `GET /api/states/:stateId`.
- [ ] `POST /api/states/:stateId/restore`.
- [ ] Web UI: project list, project overview, â€œCreate commitâ€ modal (file picker + message), timeline list, state detail drawer (metadata + download + restore).

No desktop client, no auto-sync, no branching. Plan limits (Free: 1 project, 10 states, 200MB) enforced in `state/start` and project creation.

---

## 9. Document History

| Date       | Change                                      |
|------------|---------------------------------------------|
| (initial)  | Created. Phase 1 = web-only manual commits. |

*Update this doc as the product and API evolve.*

