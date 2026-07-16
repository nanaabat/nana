import { GOS_CLI_ZIP_FILENAME } from "@/lib/constants/gos";

export const GOS_CLI_SETUP_VERSION = "0.1.0";

function escapeCmd(url: string): string {
  return url.replace(/"/g, "");
}

/** Windows one-click setup: download zip, extract, npm link, point at Esi. */
export function buildGosCliWindowsSetupCmd(appOrigin: string): string {
  const origin = escapeCmd(appOrigin.replace(/\/+$/, ""));
  const zipName = GOS_CLI_ZIP_FILENAME;
  return `@echo off
setlocal EnableExtensions
title Esi GOS CLI Setup
echo.
echo  Esi GOS CLI Setup v${GOS_CLI_SETUP_VERSION}
echo  Installs the terminal client for Seal, Pull, Zip, and status.
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 18+ is required. Install from https://nodejs.org then run this setup again.
  pause
  exit /b 1
)

set "APP_URL=${origin}"
set "ZIP_URL=%APP_URL%/api/gos/cli/download"
set "DEST=%LOCALAPPDATA%\\Esi\\gos-cli"
set "ZIP=%TEMP%\\${zipName}"

echo Downloading GOS CLI...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "try { Invoke-WebRequest -Uri '%ZIP_URL%' -OutFile '%ZIP%' -UseBasicParsing } catch { Write-Error $_.Exception.Message; exit 1 }"
if errorlevel 1 (
  echo Download failed.
  pause
  exit /b 1
)

echo Installing to %DEST% ...
if exist "%DEST%" rmdir /s /q "%DEST%"
mkdir "%DEST%" 2>nul
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "Expand-Archive -Path '%ZIP%' -DestinationPath '%DEST%' -Force"
if errorlevel 1 (
  echo Unpack failed.
  pause
  exit /b 1
)

cd /d "%DEST%\\gos-cli"
call npm link
if errorlevel 1 (
  echo npm link failed. You can still run: node "%DEST%\\gos-cli\\bin\\gos.js"
) else (
  echo Linked: gos is on your PATH for this user.
)

setx ESI_WEB_ORIGIN "%APP_URL%" >nul
echo.
echo  ESI_WEB_ORIGIN set to %APP_URL%
echo  Next: set ESI_ACCESS_TOKEN to your Esi session Bearer JWT, then:
echo    gos init --vault ^<vault-id^>
echo    gos seal .\\model.3dm
echo.
echo  Vault IDs: open Workspace on %APP_URL% after you subscribe to GOS.
echo.
pause
`;
}

/** macOS / Linux setup script. */
export function buildGosCliUnixSetupSh(appOrigin: string): string {
  const origin = appOrigin.replace(/\/+$/, "").replace(/'/g, "'\\''");
  const zipName = GOS_CLI_ZIP_FILENAME;
  return `#!/usr/bin/env bash
set -euo pipefail
echo ""
echo " Esi GOS CLI Setup v${GOS_CLI_SETUP_VERSION}"
echo " Installs the terminal client for Seal, Pull, Zip, and status."
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18+ is required. Install from https://nodejs.org then run this setup again."
  exit 1
fi

APP_URL='${origin}'
ZIP_URL="$APP_URL/api/gos/cli/download"
DEST="\${HOME}/.local/share/esi/gos-cli"
ZIP="\${TMPDIR:-/tmp}/${zipName}"

echo "Downloading GOS CLI..."
curl -fsSL "$ZIP_URL" -o "$ZIP"

echo "Installing to $DEST ..."
rm -rf "$DEST"
mkdir -p "$DEST"
unzip -q -o "$ZIP" -d "$DEST"

cd "$DEST/gos-cli"
if npm link; then
  echo "Linked: gos is on your PATH for this user."
else
  echo "npm link failed. You can still run: node $DEST/gos-cli/bin/gos.js"
fi

SHELL_RC=""
if [ -n "\${ZSH_VERSION:-}" ] || [ "\${SHELL:-}" = "/bin/zsh" ]; then
  SHELL_RC="\$HOME/.zshrc"
elif [ -n "\${BASH_VERSION:-}" ] || [ "\${SHELL:-}" = "/bin/bash" ]; then
  SHELL_RC="\$HOME/.bashrc"
fi

echo ""
echo " Add to your shell (and restart the terminal):"
echo "   export ESI_WEB_ORIGIN=$APP_URL"
echo "   export ESI_ACCESS_TOKEN=<your Bearer JWT>"
echo ""
echo " Then:"
echo "   gos init --vault <vault-id>"
echo "   gos seal ./model.3dm"
echo ""
echo " Vault IDs: open Workspace on $APP_URL after you subscribe to GOS."
echo ""
`;
}
