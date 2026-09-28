/**
 * Dood Setup - CAD adapter + parking permit bootstrap + entitled models.
 * User-facing name is Dood. Route remains /api/ooo/setup.
 * Rhino install reuses the mature McNeel + registry-first path (same as old Echo Setup).
 */

import { ILLUSTRATOR_PLUGIN_INSTALL_PS } from "@/lib/illustrator/install-plugin-powershell";
import { buildEchoProfilePersistPsFragment } from "@/lib/echo/echo-host-profiles";
import { buildDoudUxConsentPsFragment } from "@/lib/echo/doud-ux-consent-stamp";
import { buildDoudBuddyStampPsFragment } from "@/lib/echo/doud-buddy-stamp";
import {
  buildDoudMicWindowsHintCmdEchoFragment,
  buildDoudMicWindowsHintPsFragment,
} from "@/lib/echo/doud-mic-windows-hint";
import { OOO_SETUP_CONFIG_BASENAME, OOO_SETUP_VERSION } from "@/lib/ooo/ooo-setup-model";
import type { OooProductSku } from "@/lib/ooo/product-capabilities";
import type { OooSetupHostsScope } from "@/lib/ooo/setup-hosts";
import {
  doodSetupLabelVersion,
  rhinoPluginMarkerForBuddy,
  type DoodBuddy,
} from "@/lib/rhino/echo-setup-version";
import { buildRhinoInstallPsFragment } from "@/lib/rhino/rhino-install-ps-fragment";

function psEscape(s: string): string {
  return s.replace(/'/g, "''");
}

/** Shared CAD host installers (detect-and-install). Avoid "plugin" in Write-Host copy. */
const OOO_HOST_INSTALLERS = `
${buildRhinoInstallPsFragment("/dood")}

function Install-OooRevitIfDetected {
  $years = @("2027", "2026", "2025", "2024")
  $installed = $false
  foreach ($year in $years) {
    $addinsRoot = Join-Path $env:APPDATA "Autodesk\\Revit\\Addins\\$year"
    if (-not (Test-Path (Split-Path $addinsRoot -Parent))) { continue }
    Write-Host "  [Revit] $year detected" -ForegroundColor Cyan
    $zipPath = Join-Path $env:TEMP "ooo-revit-$year.zip"
    $extract = Join-Path $env:TEMP "ooo-revit-extract-$year"
    try {
      New-Item -ItemType Directory -Force -Path $addinsRoot | Out-Null
      Invoke-WebRequest -Uri "$AppUrl/api/revit/download?version=$year&format=zip" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 60
      if (Test-Path $extract) { Remove-Item -Recurse -Force $extract }
      Expand-Archive -LiteralPath $zipPath -DestinationPath $extract -Force
      Get-ChildItem $extract -Recurse -File | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $addinsRoot $_.Name) -Force
      }
      Write-Host "  [OK] Doud for Revit $year" -ForegroundColor Green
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
    Write-Host "  [Revit] not detected - skip" -ForegroundColor DarkGray
  }
  return $installed
}

${ILLUSTRATOR_PLUGIN_INSTALL_PS}

function Install-OooIllustratorIfLive {
  return Install-EchoIllustratorPlugin
}
`;

export function buildOooInstallScript(
  appUrl: string,
  accessToken: string,
  enableProducts: readonly OooProductSku[],
  hosts: OooSetupHostsScope = "all",
  refreshToken?: string | null,
  buddy: DoodBuddy = "quiet",
): string {
  const safeUrl = psEscape(appUrl);
  const safeToken = psEscape(accessToken);
  const safeRefresh = psEscape(refreshToken ?? "");
  const productsPs = enableProducts.map((p) => `'${p}'`).join(",");
  const refreshLine =
    safeRefresh.length > 0
      ? `$RefreshToken = '${safeRefresh}'`
      : `$RefreshToken = $null`;
  const hostsScope = hosts;
  const labelVersion = doodSetupLabelVersion(buddy);

  return `# Dood Setup - Esi (CAD adapter + entitled models)
$ErrorActionPreference = "Stop"
$OooSetupVersion = '${labelVersion}'
$EchoSetupVersion = '${labelVersion}'
$RhinoPluginMarkerVersion = '${rhinoPluginMarkerForBuddy(buddy)}'
$RhinoPluginChannel = '${buddy}'
$RhinoPluginMarkerCeiling = '${buddy === "voice" ? "" : rhinoPluginMarkerForBuddy("quiet")}'
$HostsScope = '${hostsScope}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$EnableProducts = @(${productsPs})
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Doud v$OooSetupVersion (sounds like dude)" -ForegroundColor Cyan
Write-Host "  One install: Rhino, Revit, and Illustrator (only apps on this PC)" -ForegroundColor Cyan
Write-Host "  Installing..." -ForegroundColor Cyan
${buddy === "voice" ? `Write-Host "  Doud voice on. Say hey doud, doud, or dude." -ForegroundColor Cyan
${buildDoudMicWindowsHintPsFragment()}` : `Write-Host ""`}

$esiDir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
${buildDoudUxConsentPsFragment("install_rhino")}
${buildDoudBuddyStampPsFragment(buddy)}
${buildEchoProfilePersistPsFragment()}
if (-not (Ensure-EchoHostSession)) { exit 1 }

$config = @{
  appUrl = $AppUrl
  accessToken = $Token
}
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) { $config.ooo_endpoint = $session.ooo_endpoint }
} catch {}
Save-EchoHostProfile $config $AppUrl

${OOO_HOST_INSTALLERS}

$results = @()
if ($HostsScope -eq 'all' -or $HostsScope -eq 'rhino') {
  $results += [pscustomobject]@{ Host = 'rhino'; Ok = (Install-OooRhinoIfDetected -PreferredVersion '8') }
}
if ($HostsScope -eq 'all' -or $HostsScope -eq 'revit') {
  $results += [pscustomobject]@{ Host = 'revit'; Ok = (Install-OooRevitIfDetected) }
}
if ($HostsScope -eq 'all' -or $HostsScope -eq 'illustrator') {
  $results += [pscustomobject]@{ Host = 'illustrator'; Ok = (Install-OooIllustratorIfLive) }
}

$okCount = @($results | Where-Object { $_.Ok -eq $true }).Count
$failCount = @($results | Where-Object { $_.Ok -eq $false }).Count
Write-Host ""
if ($okCount -eq 0) {
  if ($failCount -gt 0) {
    Write-Host "  Install failed. Quit Rhino fully, then re-run Doud from $AppUrl/dood." -ForegroundColor Yellow
  } else {
    Write-Host "  No CAD apps found. Install Rhino, Revit, or Illustrator, then re-run Doud." -ForegroundColor Yellow
  }
  exit 1
}

$now = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")

if ($EnableProducts -contains "echo") {
  try {
    [Environment]::SetEnvironmentVariable("OOO_MVP1B", "1", "User")
    $env:OOO_MVP1B = "1"
  } catch {}
}
if ($EnableProducts -contains "orwd") {
  try {
    [Environment]::SetEnvironmentVariable("OOO_FORWARD", "1", "User")
    $env:OOO_FORWARD = "1"
  } catch {}
  $orwdConfig = @{
    setup_model_id = "orwd-setup-r0"
    setup_version = $OooSetupVersion
    bundle_id = "OOO-ORWD-r0"
    requires_echo = $false
    recommends_echo = $true
    engine_profile_id = "OOO-ORWD-r0"
    enabled_at = $now
    app_url = $AppUrl
  }
  $orwdConfig | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "orwd-setup.json") -Encoding UTF8
}
if ($EnableProducts -contains "mist") {
  try {
    [Environment]::SetEnvironmentVariable("OOO_MIST", "1", "User")
    $env:OOO_MIST = "1"
  } catch {}
  $mistConfig = @{
    setup_model_id = "mist-setup-r0"
    setup_version = $OooSetupVersion
    bundle_id = "OOO-MIST-r0"
    requires_echo = $false
    recommends_echo = $true
    engine_profile_id = "OOO-MIST-r0"
    enabled_at = $now
    app_url = $AppUrl
  }
  $mistConfig | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "mist-setup.json") -Encoding UTF8
}
if ($EnableProducts -contains "inum") {
  try {
    [Environment]::SetEnvironmentVariable("OOO_INUM", "1", "User")
    $env:OOO_INUM = "1"
  } catch {}
  $inumConfig = @{
    setup_model_id = "inum-setup-r0"
    setup_version = $OooSetupVersion
    enabled_at = $now
    app_url = $AppUrl
  }
  $inumConfig | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "inum-setup.json") -Encoding UTF8
}

$oooConfig = @{
  setup_model_id = "ooo-setup-r0"
  setup_version = $OooSetupVersion
  enable_products = $EnableProducts
  hosts_scope = $HostsScope
  enabled_at = $now
  app_url = $AppUrl
}
$oooConfig | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "${OOO_SETUP_CONFIG_BASENAME}") -Encoding UTF8
$doodConfig = @{
  adapter = "dood"
  setup_version = $OooSetupVersion
  enable_products = $EnableProducts
  hosts_scope = $HostsScope
  enabled_at = $now
  app_url = $AppUrl
}
$doodConfig | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "dood-setup.json") -Encoding UTF8

Write-Host ""
if ($EnableProducts.Count -eq 1 -and $EnableProducts[0] -eq 'echo') {
  Write-Host "  Doud ready. Open Rhino and Connect (dc)." -ForegroundColor Green
} else {
  Write-Host "  Doud ready. Open your CAD app and Connect." -ForegroundColor Green
}
${buddy === "voice" ? buildDoudMicWindowsHintPsFragment() : ""}
Write-Host "  powered by ooo" -ForegroundColor DarkGray
Write-Host ""
`;
}

export function buildOooSetupCmd(
  appUrl: string,
  accessToken: string,
  enableProducts: readonly OooProductSku[],
  hosts: OooSetupHostsScope = "all",
  refreshToken?: string | null,
  buddy: DoodBuddy = "quiet",
): string {
  const labelVersion = doodSetupLabelVersion(buddy);
  const ps1 = buildOooInstallScript(
    appUrl,
    accessToken,
    enableProducts,
    hosts,
    refreshToken,
    buddy,
  );
  if (/[^\x09\x0A\x0D\x20-\x7E]/.test(ps1)) {
    throw new Error(
      "Dood Setup PowerShell payload must be ASCII-only (found non-ASCII). Replace em-dashes/smart quotes.",
    );
  }
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Doud v${labelVersion}${buddy === "voice" ? " + voice buddy" : ""}
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Doud v${labelVersion}${buddy === "voice" ? " + voice buddy" : ""}
echo   Installing...
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt Dood.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('Dood-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Dood failed. Sign in at ${appUrl}/dood and re-download.
  echo.
  pause
  exit /b 1
)
echo.
echo   Success! Open Rhino and Connect (dc).
${buddy === "voice" ? buildDoudMicWindowsHintCmdEchoFragment() : ""}echo   powered by ooo
echo.
pause
exit /b 0
${payload}
`;
}
