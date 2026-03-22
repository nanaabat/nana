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

## `installer.nsh` (PATH)

- **No `EnvVarUpdate.nsh`** — the portable NSIS used on GitHub Actions often **does not** resolve that include. We use **`WinMessages.nsh`** + **HKCU `Environment` `Path`** on install, and **PowerShell** on uninstall to remove the exact `$INSTDIR` segment.
- **Do not add `Function un.*` in this file** — that triggers NSIS **warning 6020** when merged with electron-builder’s script (`WriteUninstaller` context). Keep uninstall logic only inside **`!macro customUnInstall`**.
- **`nsis.warningsAsErrors: false`** in `electron-builder.config.cjs` avoids CI failing on remaining NSIS warnings.
- If **`WinMessages.nsh`** were ever missing (very unlikely), replace `${HWND_BROADCAST}` / `${WM_WININICHANGE}` with the numeric constants from the NSIS manual.
