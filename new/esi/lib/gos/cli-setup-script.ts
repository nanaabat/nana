import { GOS_CLI_ZIP_FILENAME } from "@/lib/constants/gos";

export const GOS_CLI_SETUP_VERSION = "0.1.0";

function escapeCmd(url: string): string {
  return url.replace(/"/g, "");
}

function tokenToBase64(accessToken: string): string {
  return Buffer.from(accessToken, "utf8").toString("base64");
}

/**
 * Windows one-click setup: download zip, extract, npm link, write private credentials.
 * accessToken is embedded only in the authenticated download (not on a public page).
 */
export function buildGosCliWindowsSetupCmd(appOrigin: string, accessToken: string): string {
  const origin = escapeCmd(appOrigin.replace(/\/+$/, ""));
  const zipName = GOS_CLI_ZIP_FILENAME;
  const tokenB64 = tokenToBase64(accessToken);
  return `@echo off
setlocal EnableExtensions
title Esi GOS CLI Setup
echo.
echo  Esi GOS CLI Setup v${GOS_CLI_SETUP_VERSION}
echo  Installs the terminal client and authorizes this PC for your Esi account.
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
set "CRED_DIR=%USERPROFILE%\\.esi"
set "CRED_FILE=%CRED_DIR%\\gos-credentials.json"
set "TOKEN_B64=${tokenB64}"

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

echo Writing private credentials to %CRED_FILE% ...
if not exist "%CRED_DIR%" mkdir "%CRED_DIR%"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$t=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:TOKEN_B64)); $o=@{access_token=$t; web_origin='%APP_URL%'; updated_at=(Get-Date).ToUniversalTime().ToString('o')} | ConvertTo-Json -Compress; New-Item -ItemType Directory -Force -Path '%CRED_DIR%' | Out-Null; Set-Content -Path '%CRED_FILE%' -Value $o -Encoding utf8"
if errorlevel 1 (
  echo Could not write credentials file.
  pause
  exit /b 1
)

setx ESI_WEB_ORIGIN "%APP_URL%" >nul
echo.
echo  Setup complete. Credentials stay on this PC (not shared).
echo  Next (new terminal):
echo    gos init --vault ^<vault-id^>
echo    gos seal .\\model.3dm
echo.
echo  Vault IDs: Workspace on %APP_URL%
echo.
pause
`;
}

/** macOS / Linux setup script (authenticated download embeds access token). */
export function buildGosCliUnixSetupSh(appOrigin: string, accessToken: string): string {
  const origin = appOrigin.replace(/\/+$/, "").replace(/'/g, "'\\''");
  const zipName = GOS_CLI_ZIP_FILENAME;
  const tokenB64 = tokenToBase64(accessToken);
  return `#!/usr/bin/env bash
set -euo pipefail
echo ""
echo " Esi GOS CLI Setup v${GOS_CLI_SETUP_VERSION}"
echo " Installs the terminal client and authorizes this machine for your Esi account."
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18+ is required. Install from https://nodejs.org then run this setup again."
  exit 1
fi
if ! command -v unzip >/dev/null 2>&1; then
  echo "unzip is required."
  exit 1
fi

APP_URL='${origin}'
ZIP_URL="$APP_URL/api/gos/cli/download"
DEST="\${HOME}/.local/share/esi/gos-cli"
ZIP="\${TMPDIR:-/tmp}/${zipName}"
CRED_DIR="\${HOME}/.esi"
CRED_FILE="\$CRED_DIR/gos-credentials.json"
TOKEN_B64='${tokenB64}'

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

echo "Writing private credentials to $CRED_FILE ..."
mkdir -p "$CRED_DIR"
chmod 700 "$CRED_DIR" 2>/dev/null || true
TOKEN_B64="$TOKEN_B64" APP_URL="$APP_URL" CRED_FILE="$CRED_FILE" node <<'NODE'
const fs = require("fs");
const path = require("path");
const file = process.env.CRED_FILE;
const token = Buffer.from(process.env.TOKEN_B64, "base64").toString("utf8");
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(
  file,
  JSON.stringify({
    access_token: token,
    web_origin: process.env.APP_URL,
    updated_at: new Date().toISOString(),
  }),
  { mode: 0o600 }
);
NODE

echo ""
echo " Setup complete. Credentials stay on this machine (not shared)."
echo " Next:"
echo "   gos init --vault <vault-id>"
echo "   gos seal ./model.3dm"
echo ""
echo " Vault IDs: Workspace on $APP_URL"
echo ""
`;
}
