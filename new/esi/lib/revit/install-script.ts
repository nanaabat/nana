/** One-click Echo setup for Revit on Windows (authorize + install add-in). */

import {
  REVIT_ECHO_SETUP_VERSION,
  REVIT_INSTALL_PROBE_ORDER,
  type SupportedRevitVersion,
} from "@/lib/revit/revit-versions";

/** ASCII-only generated PowerShell for Windows PS 5.1 UTF-8 safety. */
export function buildRevitFullInstallScript(
  appUrl: string,
  accessToken: string,
  preferredYear: SupportedRevitVersion = "2027",
  refreshToken?: string | null,
): string {
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeToken = accessToken.replace(/'/g, "''");
  const safeRefresh = (refreshToken ?? "").replace(/'/g, "''");
  const refreshLine =
    safeRefresh.length > 0
      ? `$RefreshToken = '${safeRefresh}'`
      : `$RefreshToken = $null`;

  const yearList = REVIT_INSTALL_PROBE_ORDER.map((y) => `"${y}"`).join(", ");

  return `# Echo Setup - Revit - Esi
$ErrorActionPreference = "Stop"
$EchoSetupVersion = '${REVIT_ECHO_SETUP_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch { $null = 1 }
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$PreferredYear = '${preferredYear}'
$script:AuthHeaders = @{ Authorization = ('Bearer ' + $Token) }

Write-Host ""
Write-Host ('  Echo Setup Revit v' + $EchoSetupVersion + ' - Esi') -ForegroundColor Cyan
Write-Host '  Installing Echo for Revit...' -ForegroundColor Cyan
Write-Host ""

function Update-EchoAuthHeaders {
  $script:AuthHeaders = @{ Authorization = ('Bearer ' + $Token) }
}

function Ensure-EchoAccessToken {
  Update-EchoAuthHeaders
  try {
    $null = Invoke-RestMethod -Uri ($AppUrl + '/api/ooo/session') -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
    return $true
  } catch {
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch { $null = 1 }
    if ($status -ne 401 -and $status -ne 403) { return $true }
  }
  if (-not $RefreshToken) {
    Write-Host ('  Session expired. Sign in again at ' + $AppUrl + '/echo and re-download.') -ForegroundColor Red
    return $false
  }
  Write-Host '  Refreshing Esi session...' -ForegroundColor Yellow
  try {
    $body = @{ refresh_token = $RefreshToken } | ConvertTo-Json
    $refreshed = Invoke-RestMethod -Method Post -Uri ($AppUrl + '/api/desktop/auth/refresh') -Body $body -ContentType 'application/json' -UseBasicParsing -TimeoutSec 45
    if (-not $refreshed.token) { throw 'no token' }
    $script:Token = $refreshed.token
    $Token = $script:Token
    if ($refreshed.refresh_token) { $script:RefreshToken = $refreshed.refresh_token }
    Update-EchoAuthHeaders
    return $true
  } catch {
    Write-Host ('  Could not refresh session. Re-download from ' + $AppUrl + '/echo') -ForegroundColor Red
    return $false
  }
}

if (-not (Ensure-EchoAccessToken)) { exit 1 }

$esiDir = Join-Path $env:USERPROFILE '.esi'
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
$config = @{ appUrl = $AppUrl; accessToken = $Token }
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri ($AppUrl + '/api/ooo/session') -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) {
    $config.ooo_endpoint = $session.ooo_endpoint
    Write-Host ('  Echo cloud: ' + $session.ooo_endpoint) -ForegroundColor Cyan
  }
} catch {
  Write-Host '  Note: could not read session - config will still authorize this PC' -ForegroundColor Yellow
}
$config | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir 'config.json') -Encoding UTF8
Write-Host '  [OK] Authorized ~/.esi/config.json' -ForegroundColor Green

function Install-EchoForRevit {
  param([string]$Year)
  $label = 'Revit ' + $Year
  $addinsDir = Join-Path $env:APPDATA ('Autodesk\\Revit\\Addins\\' + $Year)
  $addinsParent = Split-Path $addinsDir -Parent
  if (-not (Test-Path $addinsParent)) {
    Write-Host ('  Skip ' + $label + ' - Revit Addins folder not found') -ForegroundColor DarkGray
    return $false
  }
  New-Item -ItemType Directory -Force -Path $addinsDir | Out-Null
  $zipPath = Join-Path $env:TEMP ('echo-revit-' + $Year + '.zip')
  $extract = Join-Path $env:TEMP ('echo-revit-extract-' + $Year)
  try {
    $url = $AppUrl + '/api/revit/download?version=' + $Year + '&format=zip'
    Write-Host ('  Downloading Echo for ' + $label + '...') -ForegroundColor Cyan
    Invoke-WebRequest -Uri $url -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
    if (Test-Path $extract) { Remove-Item -Recurse -Force $extract }
    Expand-Archive -LiteralPath $zipPath -DestinationPath $extract -Force
    Get-ChildItem $extract -Recurse -File | ForEach-Object {
      $dest = Join-Path $addinsDir $_.Name
      Copy-Item -LiteralPath $_.FullName -Destination $dest -Force
      try { Unblock-File -LiteralPath $dest -ErrorAction SilentlyContinue } catch { $null = 1 }
    }
    Write-Host ('  [OK] Installed to ' + $addinsDir) -ForegroundColor Green
    return $true
  } catch {
    $err = $_.Exception.Message
    Write-Host ('  Failed ' + $label + ': ' + $err) -ForegroundColor Red
    return $false
  } finally {
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $extract -Recurse -Force -ErrorAction SilentlyContinue
  }
}

$years = @(${yearList})
$ordered = @($PreferredYear) + @($years | Where-Object { $_ -ne $PreferredYear })
$installed = $false
foreach ($year in $ordered) {
  if ($installed) { break }
  if (Install-EchoForRevit -Year $year) { $installed = $true }
}

Write-Host ""
if (-not $installed) {
  Write-Host '  Echo for Revit could not be installed automatically.' -ForegroundColor Yellow
  Write-Host ('  Re-download from ' + $AppUrl + '/echo or build locally from ooo/connectors/ooo-for-revit') -ForegroundColor Yellow
  exit 1
}

Write-Host '  Done! Restart Revit, open a saved .rvt, OOO tab -> Connect' -ForegroundColor Green
Write-Host '  Engine profile: OOO-ECHO-r1 (shared with Rhino and other Echo hosts)' -ForegroundColor Green
Write-Host ""
`;
}

export function buildRevitEchoSetupCmd(
  appUrl: string,
  accessToken: string,
  preferredYear: SupportedRevitVersion = "2027",
  refreshToken?: string | null,
): string {
  const ps1 = buildRevitFullInstallScript(appUrl, accessToken, preferredYear, refreshToken);
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Echo Setup Revit v${REVIT_ECHO_SETUP_VERSION} - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Echo Setup Revit v${REVIT_ECHO_SETUP_VERSION} - Esi
echo   Installing Echo for Revit - please wait...
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt EchoSetup Revit.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('EchoSetup-Revit-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/echo and download again.
  pause
  exit /b 1
)
echo.
echo   Success! Restart Revit, open a saved .rvt, OOO tab - Connect
pause
${payload}
`;
}
