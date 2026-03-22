# Windows installer UX (Esi vs Cursor-style Inno)

## What we use

- **electron-builder** generates an **NSIS** installer (not Inno Setup). The **wizard layout** (sidebar, exact page titles) will differ slightly from apps like **Cursor**, which ship an **Inno Setup**-style wizard.
- **Functionally** we align with the same goals: clear **license** text, **Start menu** + **desktop** shortcuts, and **user PATH** so `Esi` works in a new terminal after restart.

## License text encoding

- Source of truth for legal copy: **`lib/legal/installer-license.json`** (web + `scripts/prep-license.cjs`).
- **`prep-license.cjs`** writes **`build/license-installer.txt`** as **UTF-8 with BOM** and sets **`nsis.unicode: true`** so Windows does not show mojibake (`â€¢`, etc.).
- Web pages: **`/legal/installer-agreement`**, **`/legal/terms`**, **`/legal/privacy`**.

## “Select Additional Tasks” page

- NSIS templates bundled with electron-builder **do not** expose a separate Inno-style “Additional tasks” page with the same checkboxes by default.
- **Behavior today:** shortcuts and PATH are applied from **`electron-builder.config.cjs`** + **`installer.nsh`** (`customInstall` / `customUnInstall`) so users get **Start menu** (under **Programs → Esi**), **desktop shortcut**, and **PATH** update without an extra wizard step.
- A **full** Cursor-clone UI would require a **custom NSIS script** or switching the packaging stack (large project).

## If `installer.nsh` fails to compile

- It **`!include "EnvVarUpdate.nsh"`**, which ships with standard NSIS. If your build machine’s NSIS layout differs, follow your **electron-builder** / NSIS version docs or temporarily comment the macros and rebuild to confirm the rest of the pipeline.
