# Esi desktop app — UI/UX, client backend, and web API

**Audience:** engineers and designers shipping or reviewing the Windows desktop client.  
**Code:** `desktop/` (Electron) · **Web:** `esi/` (Next.js App Router)  
**Companion:** [Desktop OTA releases](./esi-desktop-ota-releases.md) (installers, `latest.yml`, deploy)

---

## 1. What the app is for

The desktop app is the **local sync surface** for Esi:

- **Sign in** with the same account as the website (browser handoff, not password in Electron).
- **Pair** a machine to a **web project** using a short-lived code from the project page.
- **Watch a folder**, detect changes, and **commit “states”** (snapshots) to the project timeline.
- Use the **bubble (sidecar)** for quick commit + **project notes** without bringing the main window forward for every action.
- **Update in place** after the first install via OTA (see OTA doc).

Default API host for **packaged** builds is **`https://esi.design`**. Dev builds default to **`http://localhost:3000`**.

---

## 2. UI / UX map

### 2.1 Visual language

- **Dark, compact IDE-style** layout (grayscale base, accent for primary actions).
- **Typography:** system UI stack (Segoe UI Variable on Windows).
- **Status and errors:** top banner for blocking issues; inline copy for flows (pairing, folder, commit).
- **Version:** codename + semver (e.g. Echo / 0.2.x) exposed in the shell so support can match desktop ↔ website ↔ `latest.yml`.

### 2.2 Main window — Home

Rough **information architecture**:

| Area | Purpose |
|------|---------|
| Brand / plan | Quick read of signed-in plan (e.g. Free) and link to **Settings**. |
| **Link folder** | Chooses a directory; loads file list for commit preview; starts **FS watch** when linked. |
| **Sign in** | Starts **device auth** (opens browser). While waiting, UI shows “waiting for browser” state. |
| **Invite team** | Opens the **sidebar** (projects list / navigation); used as the entry to multi-project and collaboration affordances in the shell. |
| **Recent projects** | After sign-in, lists web projects; selecting drives **linked project** for commits. |
| **Pairing** | User enters code from web project page → `POST /api/desktop/pairing/claim`. |

**Empty / signed-out:** “Sign in to see your projects” and disabled downstream actions until `GET /api/me` succeeds.

### 2.3 Main window — Project / timeline

When a project is linked:

- **Timeline / states** load from `GET /api/projects/[id]/states`.
- **Composer** chooses lane (model / drawings / presentation / other), **commit message**, **primary file** (+ optional preview), then `POST /api/projects/[id]/states` (multipart).
- **Dirty indicator:** pending paths from the folder watcher encourage a commit (“commit recommended”).

### 2.4 Main window — Settings

- **API base URL** — For advanced users / staging. Packaged app still uses **production OTA feed** (see §4.2) so bad URLs don’t brick updates.
- **Device name** — Shown on pairing / claim payloads.
- **Sign out** — Clears token locally.

### 2.5 Bubble (sidecar)

Separate **BrowserWindow** (`?view=sidecar`):

- **Collapsed:** small circular control; **drag** moves the window (IPC drag helpers on main).
- **Expanded:** commit field, **Send** to project notes, recent **messages**.
- **Signals:** idle vs “nudge” (notes activity) vs **commit** (pending folder changes).

UX goal: **reduce context switch** between explorer-like work and Esi.

### 2.6 Error & network UX

| Symptom | Typical cause | What we do |
|---------|----------------|------------|
| Red banner: `desktop:http` / `fetch failed` | **Fixed:** main process previously used Node `fetch`; now **`net.fetch`** (Chromium stack). Rebuild client if you still see this. |
| 401 / 403 on API | Expired session, wrong host | Sign out, confirm API URL, sign in again. |
| 202 loop on exchange | User hasn’t finished browser login | Complete tab; exchange stays pending until finalize. |
| Pairing errors | Expired code, DB not migrated | Regenerate code on web; check Supabase migrations. |

---

## 3. Desktop client backend (Electron)

### 3.1 Process model

| Piece | Role |
|------|------|
| **Main** (`src/main/index.ts`) | Windows, IPC, **HTTP proxy**, file watch, **autoUpdater**, secure token storage, sidecar geometry. |
| **Preload** (`src/preload/index.ts`) | Exposes `desktopBridge` on `window` (context isolation). |
| **Renderer** (`src/renderer/`) | React UI + calls `desktopBridge.*`. |

### 3.2 Why API calls go through main (`desktop:http`)

The renderer **does not** call `fetch` for Esi APIs directly. It invokes **`desktopBridge.httpRequest` → `ipcMain.handle("desktop:http", …)`**.

**Reason:** Single place for cookies-less, consistent HTTPS behavior and (for uploads) building **multipart** bodies from base64 file payloads read on the main side.

**Important implementation detail (Windows bugfix):**  
Use Electron **`net.fetch`**, not Node’s global **`fetch`** (Undici). On packaged Windows builds, Node `fetch` often threw **`TypeError: fetch failed`**, which surfaced as **`Error invoking remote method 'desktop:http'`**. `net.fetch` uses the **same network stack as Chromium**, matching browser behavior.

On failure, the handler returns `{ ok: false, status: 0, text, json: null }` so the renderer can show a message instead of a raw IPC exception where possible.

### 3.3 Persistent config (`desktop-config.json`)

Stored under `app.getPath("userData")`:

- `deviceId` — stable UUID for auth + pairing.
- `apiBaseUrl` — default prod in packaged builds; localhost in dev.
- `linkedProjectId` / `linkedProjectTitle` — last linked project.
- `watchedFolderPath` — folder monitoring target.

**Migration:** If a packaged install had `localhost` in config, main normalizes to **`https://esi.design`**.

### 3.4 Session token

- File: encrypted with **`safeStorage`** when available; else plain file fallback.
- IPC: `desktop:get-token`, `desktop:set-token`, `desktop:clear-token`.

### 3.5 Folder watch

- `fs.watch` on the linked folder; debounced summaries sent to renderer (`desktop:folder-updated`).
- Used to populate pending change lists and sidecar “commit” signal.

### 3.6 Auto-update (packaged only)

- **electron-updater** + generic feed on **`https://esi.design/api/desktop/updates/windows`** (override with `ESI_UPDATE_FEED_BASE`).
- **Not** tied to the user-editable API URL, so staging mistakes don’t break updates.
- Interval: **30 minutes** + check around launch (see `AUTO_UPDATE_CHECK_INTERVAL_MS` in main).

---

## 4. Web backend (Next.js + Supabase)

All routes below are under the **configured app URL** (`NEXT_PUBLIC_APP_URL` / user's API base). Authentication for most routes: **`Authorization: Bearer <session>`** after exchange.

### 4.1 Desktop-specific routes

| Method | Path | Role |
|--------|------|------|
| `GET` | `/api/desktop/info` | Public: installer metadata for download UI (version, sizes, formatted dates). |
| `GET` | `/api/desktop/download/windows` | Streams current Windows installer from release dir. |
| `GET` | `/api/desktop/updates/windows/...` | **OTA:** `latest.yml`, `.exe`, `.blockmap` for electron-updater. |
| `POST` | `/api/desktop/auth/start` | Creates auth request; returns `loginUrl`, `authRequestId`, `exchangeKey`. |
| `POST` | `/api/desktop/auth/exchange` | Poll for completion; **202** pending, **410** expired, **409** already exchanged; **200** returns session token payload. |
| `POST` | `/api/desktop/auth/finalize` | **Browser (cookie session):** marks auth request complete after web login (`authRequestId` + `deviceId`). |
| *(browser page)* | `/auth/desktop-finalize` | Landing page from `loginUrl`; user signs in; page calls finalize then shows success. |
| `POST` | `/api/desktop/pairing/claim` | Claims pairing code from project page; links device to project. |

### 4.2 Shared project routes (desktop + web)

| Method | Path | Role |
|--------|------|------|
| `GET` | `/api/me` | Current user + plan. |
| `GET` | `/api/projects` | Project list for home screen. |
| `GET` | `/api/projects/[id]` | Project detail. |
| `POST` | `/api/projects/[id]/states` | Multipart state create (primary + optional preview). |
| `GET` / `POST` | `/api/projects/[id]/messages` | Project notes thread. |

### 4.3 Web-only pairing management

| Method | Path | Role |
|--------|------|------|
| `GET` / `POST` | `/api/projects/[id]/desktop-pairing` | List/create pairing sessions (browser, cookies). |
| `DELETE` | `/api/projects/[id]/desktop-pairing/[sessionId]` | Revoke session. |

### 4.4 Data / auth implementation notes

- **Desktop auth rows** live in Supabase (see migrations and `lib/db/desktop-auth.ts`): start stores secrets + expiry; finalize in browser completes the link; exchange returns tokens to the desktop.
- **Pairing sessions** are short-lived; desktop only needs the **code** the user types.

---

## 5. End-to-end flows (concise)

### Sign-in

1. Renderer: `POST /api/desktop/auth/start` with `deviceId`.
2. Main opens `loginUrl` in default browser.
3. User completes web login on `/auth/desktop-finalize`.
4. Renderer polls `POST /api/desktop/auth/exchange` until **200**.
5. Main saves session token; renderer loads `GET /api/me` + `GET /api/projects`.

### Pair + watch + commit

1. User generates code on web **Project → Desktop pairing**.
2. Desktop `POST /api/desktop/pairing/claim` with code + `deviceName` + `deviceId`.
3. User picks folder; main watches path.
4. On commit: multipart `POST /api/projects/[id]/states` with lane + message + files.

---

## 6. Release checklist (developer)

1. Bump `desktop/package.json` version → `npm run dist:win` → `npm run verify:release`.
2. Sync artifacts into web: **`cd esi && npm run sync:desktop-release`** (or set `DESKTOP_RELEASE_DIR`).
3. Deploy **esi** so `/api/desktop/info` and OTA paths serve new files.

Details: [esi-desktop-ota-releases.md](./esi-desktop-ota-releases.md).

---

## 7. Related design specs (historical / deep dives)

- [Desktop ↔ web auth handoff](./esi-mvp-desktop-web-auth-handoff.md)
- [Folder pairing & tracking](./esi-mvp-desktop-folder-pairing-and-tracking-rules.md)
- [Sync client state machine](./esi-mvp-sync-client-state-machine.md)
- [Commit prompts & previews](./esi-mvp-desktop-commit-prompts-and-auto-preview-strategy.md)

Use this document as the **current** UI/UX + backend map; older “MVP+” specs may lag implementation.
