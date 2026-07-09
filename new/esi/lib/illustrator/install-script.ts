/** One-click Echo setup for Illustrator (authorize + UXP plugin sideload). */

import { ILLUSTRATOR_ECHO_SETUP_VERSION } from "@/lib/illustrator/echo-setup-version";

export function buildIllustratorFullInstallScript(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
): string {
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeToken = accessToken.replace(/'/g, "''");
  const safeRefresh = (refreshToken ?? "").replace(/'/g, "''");
  const refreshLine =
    safeRefresh.length > 0
      ? `$RefreshToken = '${safeRefresh}'`
      : `$RefreshToken = $null`;

  return `# Echo Setup - Illustrator - Esi
$ErrorActionPreference = "Stop"
$EchoSetupVersion = '${ILLUSTRATOR_ECHO_SETUP_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Echo Setup Illustrator v$EchoSetupVersion - Esi" -ForegroundColor Cyan
Write-Host "  Authorize + download UXP plugin for sideload" -ForegroundColor Cyan
Write-Host ""

function Update-EchoAuthHeaders {
  $script:AuthHeaders = @{ Authorization = "Bearer $Token" }
}

function Ensure-EchoAccessToken {
  Update-EchoAuthHeaders
  try {
    $null = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
    return $true
  } catch {
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch {}
    if ($status -ne 401 -and $status -ne 403) { return $true }
  }
  if (-not $RefreshToken) {
    Write-Host "  Session expired. Sign in again at $AppUrl/echo and re-download." -ForegroundColor Red
    return $false
  }
  Write-Host "  Refreshing Esi session..." -ForegroundColor Yellow
  try {
    $body = @{ refresh_token = $RefreshToken } | ConvertTo-Json
    $refreshed = Invoke-RestMethod -Method Post -Uri "$AppUrl/api/desktop/auth/refresh" -Body $body -ContentType "application/json" -UseBasicParsing -TimeoutSec 45
    if (-not $refreshed.token) { throw "no token" }
    $script:Token = $refreshed.token
    $Token = $script:Token
    if ($refreshed.refresh_token) { $script:RefreshToken = $refreshed.refresh_token }
    Update-EchoAuthHeaders
    return $true
  } catch {
    Write-Host "  Could not refresh session. Re-download from $AppUrl/echo" -ForegroundColor Red
    return $false
  }
}

if (-not (Ensure-EchoAccessToken)) { exit 1 }

$esiDir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
$config = @{ appUrl = $AppUrl; accessToken = $Token }
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) {
    $config.ooo_endpoint = $session.ooo_endpoint
    Write-Host "  Echo cloud: $($session.ooo_endpoint)" -ForegroundColor Cyan
  }
} catch {
  Write-Host "  Note: could not read ooo_endpoint from session" -ForegroundColor Yellow
}
$config | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "config.json") -Encoding UTF8
Write-Host "  [OK] Authorized ~/.esi/config.json" -ForegroundColor Green

$installDir = Join-Path $esiDir "echo-illustrator"
$zipPath = Join-Path $env:TEMP "echo-illustrator.zip"
try {
  Invoke-WebRequest -Uri "$AppUrl/api/illustrator/download" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
  if (Test-Path $installDir) { Remove-Item -Recurse -Force $installDir }
  New-Item -ItemType Directory -Force -Path $installDir | Out-Null
  Expand-Archive -LiteralPath $zipPath -DestinationPath $installDir -Force
  Write-Host "  [OK] Plugin extracted -> $installDir" -ForegroundColor Green
  Write-Host ""
  Write-Host "  In Illustrator: Plugins -> Development -> Load plugin" -ForegroundColor Yellow
  Write-Host "  Select folder: $installDir" -ForegroundColor Yellow
  Write-Host "  Open a saved .ai file, then Connect in OOO History panel." -ForegroundColor Yellow
} catch {
  Write-Host "  Download failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally {
  Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
}
Write-Host ""
`;
}

export function buildIllustratorEchoSetupCmd(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
): string {
  const ps1 = buildIllustratorFullInstallScript(appUrl, accessToken, refreshToken);
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Echo Setup Illustrator v${ILLUSTRATOR_ECHO_SETUP_VERSION} - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Echo Setup Illustrator v${ILLUSTRATOR_ECHO_SETUP_VERSION}
echo   Authorize + download UXP plugin - please wait...
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); $p = Join-Path $env:TEMP ('EchoSetup-IL-' + [guid]::NewGuid().ToString('n') + '.ps1'); [IO.File]::WriteAllText($p, [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload))); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/echo and try again.
  pause
  exit /b 1
)
echo.
echo   Success! Load the plugin in Illustrator (Development mode).
pause
${payload}
`;
}
