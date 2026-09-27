/**
 * EchoSetup v2 — one download authorizes PC and installs Echo for every
 * detected app whose host lane is setup_live (fetched from /api/echo/hosts).
 */

import { ECHO_SETUP_V2_VERSION } from "@/lib/echo/echo-setup-v2-version";
import { buildEchoProfilePersistPsFragment } from "@/lib/echo/echo-host-profiles";
import { buildDoudUxConsentPsFragment } from "@/lib/echo/doud-ux-consent-stamp";
import { ILLUSTRATOR_PLUGIN_INSTALL_PS } from "@/lib/illustrator/install-plugin-powershell";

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
    Write-Host "  [Rhino] not detected - skip" -ForegroundColor DarkGray
  }
  return $false
}

function Install-EchoRevitIfDetected {
  $years = @("2027", "2026", "2025", "2024")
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
    if (-not $anyRevit) { Write-Host "  [Revit] not detected - skip" -ForegroundColor DarkGray }
  }
  return $installed
}

${ILLUSTRATOR_PLUGIN_INSTALL_PS}

function Install-EchoIllustratorIfLive {
  param([bool]$LaneLive)
  # Bump ILLUSTRATOR_ECHO_SETUP_VERSION + ECHO_SETUP_V2_VERSION together (echo-setup-bump-policy.ts).
  if (-not $LaneLive) {
    Write-Host "  [Illustrator] lane not live on server - skip" -ForegroundColor DarkGray
    return $false
  }
  return Install-EchoIllustratorPlugin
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

  return `# Dood (legacy Echo Setup v2 path) - Esi
$ErrorActionPreference = "Stop"
$EchoSetupV2Version = '${ECHO_SETUP_V2_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Doud v2 ($EchoSetupV2Version) - all live CAD hosts (sounds like dude)" -ForegroundColor Cyan
Write-Host "  Parking permit once, then install every detected CAD app. Models appear inside Doud." -ForegroundColor Cyan
Write-Host ""

$esiDir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
${buildDoudUxConsentPsFragment("install_rhino")}
${buildEchoProfilePersistPsFragment()}
if (-not (Ensure-EchoHostSession)) { exit 1 }

$config = @{ appUrl = $AppUrl; accessToken = $Token }
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) {
    $config.ooo_endpoint = $session.ooo_endpoint
    Write-Host "  Echo cloud: $($session.ooo_endpoint)" -ForegroundColor Cyan
  }
} catch {}
Save-EchoHostProfile $config $AppUrl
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
  Write-Host "  No hosts installed. Use Doud per-host setup on $AppUrl/models/ooo or install a supported CAD app." -ForegroundColor Yellow
  exit 1
}
$doodStamp = @{
  adapter = "dood"
  setup_version = $EchoSetupV2Version
  enabled_at = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")
  app_url = $AppUrl
}
$doodStamp | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "dood-setup.json") -Encoding UTF8
Write-Host "  [OK] Wrote ~/.esi/dood-setup.json" -ForegroundColor Green
Write-Host "  Engine: OOO (Doud is the adapter). Models appear from your account." -ForegroundColor Green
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
title Doud v${ECHO_SETUP_V2_VERSION} (all hosts)
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Doud v${ECHO_SETUP_V2_VERSION} - all live CAD hosts
echo   Parking permit + install detected apps - please wait...
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); $p = Join-Path $env:TEMP ('EchoSetup-v2-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup finished with errors. Try Doud at ${appUrl}/models/ooo
  pause
  exit /b 1
)
echo.
echo   Success! Open your CAD app, save a file, and Connect.
pause
${payload}
`;
}
