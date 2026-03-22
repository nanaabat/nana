# Esi Desktop — UI parity plan (legacy “Program Files” build → new Electron app)

**Status:** Planning only — **do not treat this as a shipped UI change.**  
**Goal:** Match the **exact** UI/UX from the previous Esi Desktop install (the detailed Cursor-inspired build) while **keeping** the current web + release stack (Vercel `esi-test` / `esi-main`, GitHub `desktop-test` / `desktop-main`, download + `latest.yml`, SemVer gates).

**Legacy UI documentation:** [`esi-desktop-legacy-ui-reference.md`](./esi-desktop-legacy-ui-reference.md) — where info is stored now, token excerpt, class map, and how to use **`index-*.css`** when there is **no** repo source. Both are indexed from [`esi-desktop-index.md`](./esi-desktop-index.md) (**Legacy UI** section).

---

## 0. Source code vs documentation (why nothing was “in the repo”)

- The **old desktop codebase was intentionally deleted** from the project; there is **no** remaining reference implementation in git for that UI.
- There was **no** separate checked-in document (before these files) that fully described that UI — so anything we know comes from **(a)** this documentation pass and **(b)** a **local install** under Program Files, if still present.
- **Going forward:** treat **`esi-desktop-legacy-ui-reference.md`** + **this plan** as the **canonical written record**. Optional: vendor a copy of `index-*.css` into the repo when you start implementation (see reference doc).

---

## 1. What the legacy app actually is

From **`C:\Program Files\Esi Desktop\resources\app.asar.unpacked\dist\`** (path valid until the app is uninstalled; hashed filenames may differ by build):

| Asset | Role |
|--------|------|
| `index.html` | Vite entry: `<div id="root"></div>`, CSP allows `localhost:3000` + `https:` |
| `assets/index-*.js` | **React** production bundle (~14k+ lines minified) |
| `assets/index-*.css` | **Full design system** (~2.6k+ lines): tokens, layout, sidecar, sidebar v2, main v2, project v2, commit workspace, timeline visuals |

**Implication:** “Exact UI” is not a single HTML file — it is a **React SPA** with many components and states. Our current **`new/esi/new/desktop`** renderer is plain HTML/CSS/JS; it can **approximate** layout but will not be **pixel/component-identical** without **porting the same stack (or rebuilding components against the same CSS class map)**.

---

## 2. Design tokens & layout anchors (from legacy CSS)

The legacy stylesheet defines a coherent system you will want as **source of truth** for the next build:

- **Tokens:** `--cursor-*` / `--esi-*` (bg, surface, border, text, accent `#3b82f6`, etc.)
- **Shell:** `.app-shell` — `grid-template-columns: 280px 1fr`
- **Sidebar v2:** `.sidebar-v2__*` — timeline items, new commit, selection states
- **Main v2:** `.main-v2--commit-workspace`, `.commit-workspace-bar__*`
- **Project v2:** `.project-v2__timeline-visual`, `__timeline-dot--now`, `__timeline-now` (the “NOW” lane you cared about)
- **Sidecar:** `html/body[data-view="sidecar"]`, `.sidecar--*`, bubble + panel (optional for v1 parity if you used it)

**Practical step:** Use the shipped **`assets/index-*.css`** (see legacy reference doc for the exact path pattern). Copy it into **`new/esi/new/desktop/docs/legacy-reference/`** with a **stable filename** when you begin implementation, **or** transcribe tokens + rules into new stylesheets. There is **no** original source in-repo to prefer over this CSS.

---

## 3. What we keep unchanged (your “love this” stack)

- **Web:** Vercel projects, `staging` → `esi-test`, production → `esi-main`
- **Download + OTA:** `/api/desktop/download/windows`, `/api/desktop/updates/windows/latest.yml`, GitHub Releases tags, `ESI_DESKTOP_RELEASE_*` env vars
- **CI:** SemVer bump guard, release gates, promote job
- **Electron main:** single instance, `WEB_BASE_URL`, IPC for auth/pairing, **electron-updater** generic feed (already fixed with `provider: "generic"`)

Only the **renderer** (and optionally **preload** surface for richer IPC) should grow to host the legacy-quality UI.

---

## 4. Recommended directions (pick one for “next version”)

### Option A — **Restore React+Vite inside `new/esi/new/desktop` (recommended for true parity)**

1. Add **Vite + React + TypeScript** (match legacy if you still have `package.json` / `vite.config` in an old commit).
2. **Port or restore** components from the old repo; map routes/views to today’s **sign-in → pairing → commit** flow (same `esiDesktopApi` IPC).
3. **electron-builder** `files` / `directories.output` adjusted so `dist` from Vite is what gets packaged.
4. **CSP** in `index.html`: allow connect-src to your real `esi-test` / `esi-main` origins (legacy allowed localhost + https — tighten to your domains if possible).

**Pros:** Closest to “exact” UI; reuse CSS modules or copy legacy CSS into scoped layers.  
**Cons:** More tooling; larger bundle; need to wire every button to current IPC/API.

### Option B — **Pixel port in plain HTML/CSS (incremental)**

1. Extract **only** the layout + tokens from legacy CSS into shared `tokens.css` + `shell.css`.
2. Rebuild DOM structure by hand to match class names the legacy CSS expects (brittle if legacy used nested React-only structure).

**Pros:** No React in desktop.  
**Cons:** High maintenance; easy to drift; sidecar / complex states are painful.

### Option C — **Hybrid**

React shell for main + sidebar + timeline; keep a thin **non-React** bridge file for file pickers if needed.

---

## 5. Phased delivery (suggested versions)

| Phase | Version bump | Scope |
|--------|----------------|--------|
| **P0** | Doc + reference | This plan; optional `legacy-reference/` copy of CSS/JS **for internal diff only** (no push until you agree). |
| **P1** | e.g. `0.2.x` | Vite+React scaffold in desktop; **blank shell** with legacy tokens + `.app-shell` grid; still old functional UI behind a flag or second window. |
| **P2** | Patch bump | Sidebar v2 + main empty state matching legacy screenshots. |
| **P3** | Patch bump | Project timeline (`.project-v2__timeline-*`) wired to **real** commit list when API exists; until then, stub like today. |
| **P4** | Patch bump | Commit workspace bar + file rows; wire to existing `FormData` upload. |
| **P5** | Optional | Sidecar / `data-view="sidecar"` if product still needs it. |

Each phase should pass the **existing** SemVer + desktop source bump CI rule.

---

## 6. Source recovery checklist

- [ ] **Assume repo source is gone** (per product decision). Do not block on recovering deleted code.
- [ ] **Optional:** Search **git history** or **backups** only if you later choose to restore original React components — not required if you **build from `index-*.css`** + spec.
- [ ] **Reference bundle:** From **Program Files** `resources\app.asar.unpacked\dist\assets\index-*.css` (+ JS if you need behavior hints). Uninstall removes this — **copy early** if you need it offline.
- [ ] **De-minify** `index-*.js` only for **reading** (behavior discovery), not as a long-term source of truth.

---

## 7. QA bar for “we matched the old UI”

- [ ] Side-by-side: **legacy installed build** vs **new build** — same **grid width**, **typography**, **timeline NOW** treatment, **sidebar** density, **accent** color.
- [ ] **Sign-in / pairing / commit** still work against **`esi-test`** (or configured `ESI_WEB_BASE_URL`).
- [ ] **Auto-update** still checks the same feed URL after packaging.
- [ ] **No regression** on Windows scaling (125% / 150% DPI).

---

## 8. Explicit non-goals for this plan document

- **No automatic git push** of UI work until you sign off (per your request).
- **No change** to Vercel or release **contracts** required for UI parity — only renderer packaging and CSP/connect rules may need updates.

---

## 9. Next conversation / ticket (ready-made)

**Title:** Desktop UI parity — scaffold Vite+React + token import from legacy CSS  

**Tasks:**

1. Locate or import legacy **source**; if impossible, snapshot `legacy-reference` CSS from Program Files for token extraction.  
2. Add Vite+React to `new/esi/new/desktop` with `npm run dev` opening Electron to `http://localhost:5173` or loading built `dist` (decide dev ergonomics).  
3. Implement `AppShell` + `SidebarV2` + `ProjectTimeline` as static first frame.  
4. Connect auth flow to existing preload API.  
5. Bump **patch** SemVer and run **staging** desktop workflow once you **choose** to ship.

---

*Generated from inventory of `C:\Program Files\Esi Desktop\resources\app.asar.unpacked\dist\` (React bundle + large legacy stylesheet).*
