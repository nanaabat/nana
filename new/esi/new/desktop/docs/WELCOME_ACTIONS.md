# Welcome screen actions (main process + renderer)

_(Shipped in esi-desktop **0.7.8**.)_


The home screen has three CTAs. Behavior:

| Button | Renderer | Main process (IPC) |
|--------|----------|----------------------|
| **Open project** | `triggerFolderPicker()` | `esiDesktop.pickProjectFolder` — native **folder** dialog; returns `{ canceled, folderPath, folderName }`. Falls back to `<input webkitdirectory>` if IPC is unavailable. |
| **Open web** | `openWebAppEntry()` | `esiDesktop.openWebPath` — opens `{webBase}/login` or `{webBase}/dashboard` from the configured API host (see `WEB_BASE_URL.md`). |
| **New commit** | `handleWelcomeNewCommit()` | No extra IPC — opens sign-in modal if logged out; opens TIME MACHINE sidebar + commit panel if no project; otherwise opens the commit panel. |

Other UI (menus, title bar **Open project on web**) still uses `handleTileHistory()` → current project page or web entry, via `openWebPath` / `openProjectOnWeb`.

### `esiDesktop.openWebPath`

Payload: `{ path: string }` — must be a single path segment starting with `/` (no `://`, no `//`). Built URL: `getWebBaseUrl() + path`, then `shell.openExternal`.

### `esiDesktop.pickProjectFolder`

Returns:

```json
{ "canceled": true, "folderPath": null, "folderName": null }
```

or on success:

```json
{ "canceled": false, "folderPath": "C:\\…", "folderName": "MyProject" }
```

The renderer stores `state.folderLabel` / optional `state.folderPath` for the draft; file attachments for commits still use the file inputs (or webkit directory picker after fallback).
