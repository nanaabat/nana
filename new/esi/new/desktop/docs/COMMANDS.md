# Esi Desktop commands & backend coverage

This doc matches **`src/renderer/commands-registry.js`** (single source of truth for Explorer + slash commands).  
**Menu** actions are implemented in **`dispatchAppMenuAction`** in `renderer.js` unless marked **soon** in HTML (`menu-item-soon`).

## Status legend

| Status   | Meaning |
|----------|---------|
| **live** | Wired in the desktop; backed by current API or safe local action. |
| **stub** | Partial UX or web redirect; no full 2D/3D desktop pipeline yet. |
| **blocked** | No backend / not implemented Explorer items are visually **muted** (“blacked”). |

## Explorer (`data-explorer-cmd`)

| Command   | Status  | Dimension | Notes |
|-----------|---------|-----------|--------|
| `lane`    | live    | both      | Focuses **Layer** in commit composer (`lane_key`). |
| `2d`      | stub    | 2d        | Sheet/layout/revision linking use **web timeline** for now. |
| `3d`      | blocked | 3d        | Model checkpoints / layer snapshots **no API** yet. |
| `compare` | stub    | both      | Opens project on **web**; full compare UI not in desktop. |
| `refresh` | live    | neutral   | `GET /api/projects` refresh. |
| `commit`  | live    | both      | Opens commit panel. |
| `history` | blocked | both      | Lane filter / scrub **web app** for now. |

## Composer slash commands

Type `/` at the start of a line in the commit note, then **Enter** (not Shift+Enter).

| Command   | Behavior |
|-----------|----------|
| `/help`   | Lists slash commands + points here. |
| `/ooo` `/version` | OOO codenames; see **OOO.md**. |
| `/lane`   | Same as Explorer **lane**. |
| `/2d` `/3d` | Same messages as Explorer **2d** / **3d**. |

**Push** uses **Enter**, **Ctrl+Enter** / **⌘+Enter**, or **↑**. **Shift+Enter** inserts a new line. Paste can attach an image as preview context.

## App menu

Most items are **live** (file, edit, view, go, commit attach, help).  
Disabled **soon** items in HTML: **Go to state on timeline**, **Compare with previous**, **Filter by lane** no handlers until backend exists.

## Versioning (OOO)

Layer + OOO pills and `ooo_version` on upload are documented in **OOO.md**. Server may ignore `ooo_version` until OOO is implemented.
