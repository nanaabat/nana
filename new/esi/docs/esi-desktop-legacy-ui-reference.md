# Esi Desktop — legacy UI reference (documentation only)

**Purpose:** Preserve **what we know** about the **deleted** Esi Desktop UI so a future build can match it **without** relying on lost source code.  
**Stage:** Documentation only — not shipped UI.  
**Index:** Listed under **Legacy UI** in [`esi-desktop-index.md`](./esi-desktop-index.md).  
**Companion:** [`esi-desktop-ui-parity-plan.md`](./esi-desktop-ui-parity-plan.md) (how to implement against this reference).

---

## 1. Where this information lives (and does not)

| Location | Status |
|----------|--------|
| **Git repo (current tree)** | The **old desktop app source** was **removed on purpose** — there is **no** canonical UI source or Storybook in the repo today. |
| **Earlier “documentation”** | There was **no separate doc file** checked in that captured the full legacy UI before deletion (if something existed elsewhere, it was not in `new/esi/docs/`). |
| **This file + parity plan** | From **2026-03** onward, these two docs are the **intentional** place to record legacy UI facts for the team. |
| **Installed Windows build** | A **local** reference remains under **`C:\Program Files\Esi Desktop\`** (or equivalent) until uninstalled — see below. |

**Important:** Vite production builds **hash** asset filenames (`index-BBcYau-3.css` is an example from one install; your machine may show a **different** hash after another release). Always copy **`assets/index-*.css`** (the large file) from **your** install.

---

## 2. Stack (inferred from shipped `dist`)

- **Bundler:** Vite-style `index.html` + hashed chunks.
- **UI framework:** **React** (production bundle exposes JSX runtime).
- **Entry:** `index.html` → `<div id="root"></div>` + `type="module"` script.
- **CSP (legacy):** `connect-src` included `http://localhost:3000` and `https:` (any HTTPS) — a future app should **narrow** this to `esi-test` / `esi-main` origins where possible.

---

## 3. Canonical visual reference file: `index-*.css`

The **full design system** lives in the **single bundled CSS** next to the JS chunk, e.g.:

`C:\Program Files\Esi Desktop\resources\app.asar.unpacked\dist\assets\index-BBcYau-3.css`

**Recommended for implementation:**

1. Keep a **copy** of that file in-repo only when you explicitly decide to (e.g. `new/esi/new/desktop/docs/legacy-reference/desktop-ui-v1.css`) — treat as **design reference**, not necessarily long-term runtime.
2. Or **do not commit** the full file and instead **extract** tokens + layout rules into new `tokens.css` / component styles as you rebuild.

**Building off this file:** New React (or HTML) should either **import the copied CSS as a global layer** (watch for class collisions) or **transcribe** variables and key rules into your own modules.

---

## 4. Design tokens (`:root`) — excerpt from legacy CSS

These values are **copied** from the legacy bundle for quick access; the **full** file contains many more rules.

```css
:root {
  color-scheme: dark;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", sans-serif;
  background: #181818;
  color: #e0e0e0;

  --cursor-bg: #181818;
  --cursor-bg-secondary: #1e1e1e;
  --cursor-surface: #232323;
  --cursor-surface-hover: #2a2a2a;
  --cursor-border: #2d2d2d;
  --cursor-border-subtle: #252525;
  --cursor-text: #e0e0e0;
  --cursor-text-secondary: #a0a0a0;
  --cursor-text-muted: #6b6b6b;
  --cursor-accent: #3b82f6;
  --cursor-accent-hover: #2563eb;

  --esi-bg: var(--cursor-bg);
  --esi-sidebar: var(--cursor-bg);
  --esi-surface: var(--cursor-surface);
  --esi-surface-elevated: var(--cursor-surface-hover);
  --esi-border: var(--cursor-border);
  --esi-border-strong: #3a3a3a;
  --esi-text: var(--cursor-text);
  --esi-text-muted: var(--cursor-text-secondary);
  --esi-heading: #ffffff;
  --esi-accent: var(--cursor-accent);
  --esi-accent-hover: var(--cursor-accent-hover);
  --esi-accent-contrast: #ffffff;
  --esi-success-surface: #1a2e1a;
  --esi-success-border: #2d4a2d;
}
```

---

## 5. Class namespace map (implementer index)

Use the **full** `index-*.css` for exact selectors; this table is a **route map**.

| Area | Prefix / classes | Role |
|------|------------------|------|
| **Legacy shell** | `.app-shell`, `.sidebar`, `.brand`, `.esi-logo-mark`, `.version-picker__*` | Early layout + version dropdown |
| **Auth** | `.auth-hero`, `.auth-step`, `.card`, `.field`, `.button`, `.status-pill` | Sign-in / onboarding style |
| **Sidecar** | `[data-view="sidecar"]`, `.sidecar`, `.sidecar__panel`, `.sidecar__*` | Floating assistant / compact mode |
| **App v2 chrome** | `.app-v2`, `.titlebar`, `.titlebar__*` | In-app menu / drag region (if frameless) |
| **Sidebar v2** | `.sidebar-v2`, `.sidebar-v2__timeline*`, `.sidebar-v2__new-commit`, `.sidebar-v2__user*` | Timeline + new commit + user footer |
| **Main v2** | `.main-v2`, `.main-v2--commit-workspace` | Main stage; commit workspace variant |
| **Commit bar** | `.commit-workspace-bar__*` | Breadcrumb / file context bar |
| **Project v2** | `.project-v2`, `.project-v2__composer*`, `.project-v2__tab*`, `.project-v2__timeline-visual`, `__timeline-dot--now` | Project home, tabs, composer, **NOW** timeline |

**Behavior** (what each button *did*) is only fully recoverable from the **minified JS** or from **product spec** — this doc captures **look & structure**, not business logic.

---

## 6. Optional: vendoring the CSS into git

When you move from **documentation** to **implementation**:

1. Copy `assets/index-*.css` from Program Files to e.g. `new/esi/new/desktop/docs/legacy-reference/` with a **fixed name** (`legacy-desktop-bundle.css`).
2. Add a one-line **README** in that folder: “Snapshot from Esi Desktop install on &lt;date&gt;; hash filename was &lt;original&gt;.”
3. Update `.gitignore` if you **don’t** want the file tracked (some teams keep it local only).

---

## 7. Revision log

| Date | Note |
|------|------|
| 2026-03 | Initial doc: no prior in-repo UI archive; reference path and tokens captured from a local `Program Files\Esi Desktop` install. |
