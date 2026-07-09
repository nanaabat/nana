/**
 * EchoSetup v2 — one download authorizes PC and installs Echo for every
 * detected app whose host lane is setup_live (fetched from /api/echo/hosts).
 */

import { ECHO_SETUP_V2_VERSION } from "@/lib/echo/echo-setup-v2-version";

function psEscape(s: string): string {
  return s.replace(/'/g, "''");
}

/** PowerShell install blocks — run after shared auth; use $script:AuthHeaders, $AppUrl. */
const V2_HOST_INSTALLERS = `
function Install-EchoRhinoIfDetected {
  $pf = $env:ProgramFiles
  $pf86 = \${env:ProgramFiles(x86)}
  $installDir = Join-Path $env:ProgramData "Esi\\Echo"
  $targets = @(
    @{ Label = "Rhino 8"; Exe = Join-Path $pf "Rhino 8\\System\\Rhino.exe"; Ver = "8" },
    @{ Label = "Rhino 7"; Exe = Join-Path $pf "Rhino 7\\System\\Rhino.exe"; Ver = "7" }
  )
  $found = $false
  foreach ($row in $targets) {
    if (-not (Test-Path $row.Exe)) { continue }
    $found = $true
    Write-Host "  [Rhino] $($row.Label) detected" -ForegroundColor Cyan
    $zipPath = Join-Path $env:TEMP ("echo-rhino-" + [guid]::NewGuid().ToString("n") + ".zip")
    try {
      New-Item -ItemType Directory -Force -Path $installDir | Out-Null
      Invoke-WebRequest -Uri "$AppUrl/api/rhino/download?version=$($row.Ver)&format=zip" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
      Expand-Archive -Path $zipPath -DestinationPath $installDir -Force
      Write-Host "  [OK] Rhino plugin bundle -> $installDir" -ForegroundColor Green
      return $true
    } catch {
      Write-Host "  [Rhino] install failed: $($_.Exception.Message)" -ForegroundColor Red
      return $false
    } finally {
      Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
    }
  }
  if (-not $found) {
    Write-Host "  [Rhino] not detected — skip" -ForegroundColor DarkGray
  }
  return $false
}

function Install-EchoRevitIfDetected {
  $years = @("2025", "2024")
  $installed = $false
  foreach ($year in $years) {
    $addinsRoot = Join-Path $env:APPDATA "Autodesk\\Revit\\Addins\\$year"
    if (-not (Test-Path (Split-Path $addinsRoot -Parent))) { continue }
    Write-Host "  [Revit] $year detected" -ForegroundColor Cyan
    $zipPath = Join-Path $env:TEMP "echo-revit-$year.zip"
    $extract = Join-Path $env:TEMP "echo-revit-extract-$year"
    try {
      New-Item -ItemType Directory -Force -Path $addinsRoot | Out-Null
      Invoke-WebRequest -Uri "$AppUrl/api/revit/download?version=$year&format=zip" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
      if (Test-Path $extract) { Remove-Item -Recurse -Force $extract }
      Expand-Archive -LiteralPath $zipPath -DestinationPath $extract -Force
      Get-ChildItem $extract -Recurse -File | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $addinsRoot $_.Name) -Force
      }
      Write-Host "  [OK] Revit $year add-in -> $addinsRoot" -ForegroundColor Green
      $installed = $true
      break
    } catch {
      Write-Host "  [Revit] $year failed: $($_.Exception.Message)" -ForegroundColor Red
    } finally {
      Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath $extract -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
  if (-not $installed) {
    $anyRevit = $false
    foreach ($year in $years) {
      if (Test-Path (Join-Path $env:APPDATA "Autodesk\\Revit\\Addins\\$year")) { $anyRevit = $true; break }
    }
    if (-not $anyRevit) { Write-Host "  [Revit] not detected — skip" -ForegroundColor DarkGray }
  }
  return $installed
}

function Install-EchoIllustratorIfLive {
  param([bool]$LaneLive)
  if (-not $LaneLive) {
    Write-Host "  [Illustrator] lane not live on server — skip" -ForegroundColor DarkGray
    return $false
  }
  $installDir = Join-Path (Join-Path $env:USERPROFILE ".esi") "echo-illustrator"
  Write-Host "  [Illustrator] downloading UXP plugin (sideload in IL)" -ForegroundColor Cyan
  $zipPath = Join-Path $env:TEMP "echo-illustrator.zip"
  try {
    Invoke-WebRequest -Uri "$AppUrl/api/illustrator/download" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
    if (Test-Path $installDir) { Remove-Item -Recurse -Force $installDir }
    New-Item -ItemType Directory -Force -Path $installDir | Out-Null
    Expand-Archive -LiteralPath $zipPath -DestinationPath $installDir -Force
    Write-Host "  [OK] Illustrator plugin -> $installDir" -ForegroundColor Green
    Write-Host "  [Illustrator] Plugins -> Development -> Load plugin -> select that folder" -ForegroundColor Yellow
    return $true
  } catch {
    Write-Host "  [Illustrator] install failed: $($_.Exception.Message)" -ForegroundColor Red
    return $false
  } finally {
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
  }
}
`;

export function buildEchoSetupV2Script(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
): string {
  const safeUrl = psEscape(appUrl);
  const safeToken = psEscape(accessToken);
  const safeRefresh = psEscape(refreshToken ?? "");
  const refreshLine =
    refreshToken && refreshToken.length > 0
      ? `$RefreshToken = '${safeRefresh}'`
      : `$RefreshToken = $null`;

  return `# Echo Setup v2 (unified) - Esi
$ErrorActionPreference = "Stop"
$EchoSetupV2Version = '${ECHO_SETUP_V2_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Echo Setup v2 ($EchoSetupV2Version) - all live CAD hosts" -ForegroundColor Cyan
Write-Host "  Authorize once -> install every detected app with a live Echo lane" -ForegroundColor Cyan
Write-Host ""

function Ensure-EchoAccessToken {
  $script:AuthHeaders = @{ Authorization = "Bearer $Token" }
  try {
    $null = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
    return $true
  } catch {
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch {}
    if ($status -ne 401 -and $status -ne 403) { return $true }
  }
  if (-not $RefreshToken) {
    Write-Host "  Session expired. Re-download from $AppUrl/echo" -ForegroundColor Red
    return $false
  }
  try {
    $body = @{ refresh_token = $RefreshToken } | ConvertTo-Json
    $refreshed = Invoke-RestMethod -Method Post -Uri "$AppUrl/api/desktop/auth/refresh" -Body $body -ContentType "application/json" -UseBasicParsing -TimeoutSec 45
    $script:Token = $refreshed.token
    $Token = $script:Token
    if ($refreshed.refresh_token) { $script:RefreshToken = $refreshed.refresh_token }
    $script:AuthHeaders = @{ Authorization = "Bearer $Token" }
    return $true
  } catch { return $false }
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
} catch {}
$config | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "config.json") -Encoding UTF8
Write-Host "  [OK] Authorized ~/.esi/config.json" -ForegroundColor Green
try {
  [Environment]::SetEnvironmentVariable("OOO_MVP1B", "1", "User")
} catch {}

$manifest = Invoke-RestMethod -Uri "$AppUrl/api/echo/hosts" -UseBasicParsing -TimeoutSec 30
$liveTools = @($manifest.hosts | Where-Object { $_.setup_live -and $_.status -ne 'suspend' } | ForEach-Object { $_.tool })
Write-Host "  Live lanes: $($liveTools -join ', ')" -ForegroundColor Cyan
Write-Host ""

${V2_HOST_INSTALLERS}

$results = @()
if ($liveTools -contains 'rhino') { $results += [pscustomobject]@{ Host = 'rhino'; Ok = (Install-EchoRhinoIfDetected) } }
if ($liveTools -contains 'revit') { $results += [pscustomobject]@{ Host = 'revit'; Ok = (Install-EchoRevitIfDetected) } }
if ($liveTools -contains 'illustrator') {
  $results += [pscustomobject]@{ Host = 'illustrator'; Ok = (Install-EchoIllustratorIfLive -LaneLive $true) }
}

$okCount = @($results | Where-Object { $_.Ok }).Count
Write-Host ""
Write-Host "  Installed: $okCount / $($results.Count) attempted host(s)" -ForegroundColor $(if ($okCount -gt 0) { 'Green' } else { 'Yellow' })
if ($okCount -eq 0) {
  Write-Host "  No hosts installed. Use per-host setup on $AppUrl/echo or install a supported CAD app." -ForegroundColor Yellow
  exit 1
}
Write-Host "  Engine profile: OOO-ECHO-r1 (shared)" -ForegroundColor Green
Write-Host "  Per-host setup still available on $AppUrl/echo if you need one app only." -ForegroundColor DarkGray
Write-Host ""
`;
}

export function buildEchoSetupV2Cmd(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
): string {
  const ps1 = buildEchoSetupV2Script(appUrl, accessToken, refreshToken);
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Echo Setup v${ECHO_SETUP_V2_VERSION} (all hosts) - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Echo Setup v${ECHO_SETUP_V2_VERSION} - all live CAD hosts
echo   Authorize + install detected apps - please wait...
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); $p = Join-Path $env:TEMP ('EchoSetup-v2-' + [guid]::NewGuid().ToString('n') + '.ps1'); [IO.File]::WriteAllText($p, [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload))); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup finished with errors. Try per-host tabs at ${appUrl}/echo
  pause
  exit /b 1
)
echo.
echo   Success! Open your CAD app, save a file, and Connect.
pause
${payload}
`;
}
