# Esi Desktop — current UI/UX (living doc)

**App path:** `new/desktop/`  
**Last updated:** 2026-03-22 (**0.6.4** — command registry for 2D/3D Explorer + `/` slash commands; **Layer** + **OOO**)

Update this file whenever desktop chrome, flows, or renderer behavior changes.

### Still seeing the round **“E”**?

The **E** orb is **not** created by **0.3.6+** source. An **old `Esi.exe` / `electron.exe`** is still running or an old installer is pinned to Start. **Quit tray →** run `npm run stop-old` from `new/desktop` **→** Task Manager **→** read `new/desktop/README.md`.

## Design intent

- **Chrome:** Custom **frameless** title bar (Windows-style **min / max / close**) with **`-webkit-app-region` drag** on the title strip; window controls use **IPC** (`send` + `ipcMain.on`) for reliability. **App menus** (File … Help) with working dropdowns + **Commit** + toolbar icons (+, navigation, panel toggles) + **Search** — Cursor / VS Code–style density and hierarchy.
- **Title search (`#tbSearchWrap`):** **Compact** by default; **expands (“pops”)** on click/focus; **click outside** or **Escape** collapses. While **`#composerBody` is focused** (committing), the search **hides** so attention stays on the commit note; it returns when the composer blurs.
- **Title bar books (`#tbBookHome`, `#tbBookExplorer`):** Placed **before** **‹ ›**. **First book** → **welcome / home** (`#viewHome`; closes account rail, commit panel, layout sidebar). **Second book** → **`#layoutSidebar`** **Explorer** mode: activity strip + **No folder opened** + **Clone repository**. **‹ ›** in the Explorer **header** (`#explorerSubviewNav`) switch **simple** (folder pane only — Cursor ref. image 2) vs **full** (**Outline** + **Timeline** expanded — ref. image 3). **▢** toggles **Time machine** sidebar (`data-mode="timeline" | "explorer"` on `#layoutSidebar`).
- **Theme:** **Strictly neutral** dark UI: near-black app shell (`#0c0c0c`), layered panels, soft **rgba borders**, **no loud chromatic accent** on chrome. **Inter** + **JetBrains Mono** for path/meta text where used.
- **Account rail:** Left icon opens **esi**, **+ New commit**, **TIME MACHINE** projects, pairing, **Sign in** / **Open web**.
- **Home view (center stage):** **Welcome dashboard** — brand, **Open project / Open web / New commit** CTAs, **Recent projects**, **Recent commits**. Folder status remains in the **info strip** + **status bar**.

### Commit panel — Cursor-style “Composer” dock (0.6.x)

- **Placement:** **Left by default** (`#commitSidePanel`). **⇄** in the panel header toggles **right** dock (`commit-dock-right` + `localStorage` `esi_desktop_commit_dock_side`).
- **Structure (matches Cursor chat / Composer reference):**
  1. **Header row (outside the main card):** **`›` + `> N Files`** (attachments count) · **folder** picker · **Undo All** · **Keep All** · **Review** (pill) · **Echo ▾** (web/version panel).
  2. **Main card** (`#1e1e1e`, rounded ~10px, thin border): **textarea** (`#composerBody`) with placeholder **`Plan, @ for context, / for commands`**.
  3. **Embedded footer row (inside the same card):**
     - **Left — Layer (∞):** Lane / track for this push — **Model**, **Drawings**, **Presentation**, **Other** (API `lane_key` values: `model`, `drawings`, `presentation`, `other`). *How “Layer” maps to future OOO semantics is TBD* (see `new/desktop/docs/OOO.md`).
     - **Right — OOO:** Bundle **tier** codename — **Moment**, **Echo**, **Trace**, **Snapshot**, **Arc** (stored per tab; sent as `ooo_version` on push). Not the same as OOO **Chronicle** (history → Timeline). Full spec is **preview** — see **`new/desktop/docs/OOO.md`**.
     - **Toolbar:** Sync spinner · **preview/gallery** attach · **mic** stub · **↑** push (neutral circular styling; primary file attach is via **`> N Files`** click).
- **Textarea behavior:**
  - **Auto height** between min/max (~112–320px) as content grows.
  - **Ctrl+Enter** / **⌘+Enter** submits when **Push** is enabled (same as **↑**).
  - Tooltip on field documents the shortcut.
- **Persistence (tabs):** Each commit tab stores draft text, **`laneKey`**, and **`oooVersion`** in renderer `localStorage` (see table below).

### Toggle commit panel

**Commit** menu, title bar **+** (opens panel and **new tab**), **›**, **right panel** icon, account **+ New commit**.

## Main window + tray (0.3.6+)

- **No legacy “E” bubble at startup:** Older builds showed a small round **E** on the desktop — **0.3.6+ does not create that**. If you still see it, **Quit** every **Esi Desktop** / **electron** from Task Manager and run **`npm run dev`** or reinstall from a current build.
- **Close (×) on the title bar:** **Closes** the window (standard desktop UX); app may **stay in tray** depending on build — use **Quit** from tray to exit fully.

## Commit HUD (optional)

- **Not shown automatically.** Open from tray: **Show commit HUD**.
- **Next.js–style panel:** Dark card, rows (**Project**, **Lane**), **Commit note** textarea, **Open Esi Desktop** (sends note into the side composer and opens the commit panel).
- **× in the HUD title bar:** Closes the HUD only. Reopen anytime from **Show commit HUD**.
- **Persistence:** `%userData%/esi-commit-hud-bounds.json` stores `{ x, y }` when you drag the HUD.
- **IPC:** `esiDesktop.commitHudClose`, `esiDesktop.commitHudOpenMain` · renderer listens for `esi-desktop:composer-draft`.

## Tray

- Tooltip **“Esi Desktop”**; menu **Open Esi Desktop** · **Show commit HUD** · **Quit**. **Quit** destroys the HUD (if open), the main window, and exits the app.
- **Second instance:** Focuses the main window; in dev, **`reloadIgnoringCache()`** on main + HUD (if open).

## Information & status

- **Info strip:** Clock + moments + folder hint.
- **Status bar:** Branch + lane + **|** + folder + draft label · web version · placeholders + **Sign out**.

## Auth & data sync (web parity)

- **Sign-in:** Modal → browser handoff; token in `localStorage` (`esi_desktop_token`).
- **Projects:** `GET /api/projects` with bearer token.
- **Commits:** `POST /api/projects/:id/states` with bearer + FormData (`commit_message`, `lane_key`, file hashes, **`ooo_version`** — server may ignore until OOO is implemented).

## Persistence (local)

| Location | Purpose |
|----------|--------|
| Renderer `localStorage` | `esi_device_id`, token, project id, commit **tabs** (draft, **`laneKey`**, **`oooVersion`**), active tab, commit panel open flag, `esi_desktop_commit_dock_side` (`left` / `right`) |
| Main `userData/esi-commit-hud-bounds.json` | Commit HUD window position (optional) |

## Backend surfaces used

- `GET /api/desktop/info`, desktop auth + pairing routes, `GET /api/projects`, `POST /api/projects/[id]/states`.

## Dev workflow (why UI “didn’t update”)

- The app uses **single-instance lock**. A **second** `npm run dev` exits immediately and only wakes the first process.
- **Second instance (dev):** **`reloadIgnoringCache()`** on the **main** window (and **Commit HUD** if open).
- **Unpackaged dev:** `disable-http-cache` + **`session.defaultSession.clearCache()`** before first load; console logs **resolved path** to `index.html`.
- **Main process** changes (`main.js`, `preload.js`) still need a **full quit** (tray **Quit**), then `npm run dev` again.
- **Installed** builds from `build:win` do **not** auto-update from your repo; rebuild the installer to ship UI changes.

## App menus (0.4.1+)

- **File:** New commit tab, open folder, open project on web, **Recent projects** (dynamic), close tab / close all tabs, sign out, **Quit** (exits app via `esiDesktop.appQuit`).
- **Edit:** Undo/redo (composer), cut/copy/paste, select all, find/replace in commit note.
- **Selection:** Select all in composer, **Lane** (model/drawings/presentation/other), reveal project in sidebar.
- **View:** Toggle commit panel, toggle account rail, dock left/right, zoom in/out/reset (`adjustZoom` / `resetZoom` IPC).
- **Go:** Back/forward (same as title bar), open current project on web, Esi home; “Go to state…” placeholder (disabled).
- **Commit:** New commit, open panel, submit to timeline, lane, attach primary/preview, clear note.
- **Timeline:** Refresh projects, open timeline on web, **Select project** list (dynamic); compare/filter placeholders (disabled).
- **Help:** Web links (`/docs`, `/changelog`, `/support`), shortcuts dialog, **About** (desktop `app.getVersion()`).

Click outside or **Escape** closes menus. Help URLs are relative to **web base** — adjust routes in the web app or change `dispatchAppMenuAction` in `renderer.js`.

## OOO versioning (preview)

- **Canonical doc:** `new/desktop/docs/OOO.md` — codenames, future versioning models, Layer vs lane notes.
- **README:** `new/desktop/README.md` links to OOO and stale-**E** troubleshooting.

## Commands (2D/3D coverage)

- **Registry:** `new/desktop/src/renderer/commands-registry.js` — Explorer outline/timeline commands (`live` / `stub` / `blocked`) and **muted styling** for blocked items.
- **Slash commands:** In the commit note, lines starting with `/` + **Enter** (e.g. `/help`, `/2d`, `/3d`, `/ooo`) — see **`new/desktop/docs/COMMANDS.md`**.
- **Menus:** Most app menu actions are live; items marked **soon** in HTML stay disabled until backends exist.

## Known gaps / next UI work

- Title bar search still home-only; voice mic stub.
- Tray icon is minimal; replace with branded asset when available.
- **macOS:** validate tray / hide-on-close behavior.

## Reference images (user-provided)

Stored under workspace `assets/`; used as loose visual targets for Cursor-like density and docked commit UX.
