/** One-click Echo/Dood setup for Rhino 7/8 on Windows (authorize + install plugin). */

import { buildDoudBuddyStampPsFragment } from "@/lib/echo/doud-buddy-stamp";
import {
  buildDoudMicWindowsHintCmdEchoFragment,
  buildDoudMicWindowsHintPsFragment,
} from "@/lib/echo/doud-mic-windows-hint";
import { buildDoudUxConsentPsFragment } from "@/lib/echo/doud-ux-consent-stamp";
import { buildEchoProfilePersistPsFragment } from "@/lib/echo/echo-host-profiles";
import {
  doodSetupLabelVersion,
  rhinoPluginMarkerForBuddy,
  type DoodBuddy,
} from "@/lib/rhino/echo-setup-version";
import { buildRhinoInstallPsFragment } from "@/lib/rhino/rhino-install-ps-fragment";

export function buildFullInstallScript(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
  buddy: DoodBuddy = "quiet",
): string {
  const labelVersion = doodSetupLabelVersion(buddy);
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeToken = accessToken.replace(/'/g, "''");
  const safeRefresh = (refreshToken ?? "").replace(/'/g, "''");
  const refreshLine =
    safeRefresh.length > 0
      ? `$RefreshToken = '${safeRefresh}'`
      : `$RefreshToken = $null`;

  return `# Dood - Esi (auto-install for Rhino)
$ErrorActionPreference = "Stop"
$EchoSetupVersion = '${labelVersion}'
$RhinoPluginMarkerVersion = '${rhinoPluginMarkerForBuddy(buddy)}'
$RhinoPluginChannel = '${buddy}'
$RhinoPluginMarkerCeiling = '${buddy === "voice" ? "" : rhinoPluginMarkerForBuddy("quiet")}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$PreferredVersion = '${preferredVersion}'
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Doud v$EchoSetupVersion (sounds like dude)" -ForegroundColor Cyan
Write-Host "  Installing..." -ForegroundColor Cyan
${buddy === "voice" ? buildDoudMicWindowsHintPsFragment() : ""}

$esiDir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
${buildDoudBuddyStampPsFragment(buddy)}
${buildDoudUxConsentPsFragment("install_rhino")}
${buildEchoProfilePersistPsFragment()}
if (-not (Ensure-EchoHostSession)) { exit 1 }

$config = @{
  appUrl = $AppUrl
  accessToken = $Token
}
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) {
    $config.ooo_endpoint = $session.ooo_endpoint
  }
} catch {}
Save-EchoHostProfile $config $AppUrl
try {
  [Environment]::SetEnvironmentVariable("OOO_MVP1B", "1", "User")
  $env:OOO_MVP1B = "1"
} catch {}

# Never leave a localhost OOO_API override when Esi wrote a hosted Core URL.
if ($config.ooo_endpoint -and ($config.ooo_endpoint -notmatch "127\\.0\\.0\\.1|localhost")) {
  foreach ($scope in @("User", "Machine")) {
    try {
      $v = [Environment]::GetEnvironmentVariable("OOO_API", $scope)
      if ($v -and ($v -match "127\\.0\\.0\\.1|localhost")) {
        [Environment]::SetEnvironmentVariable("OOO_API", $null, $scope)
      }
    } catch {}
  }
}

${buildRhinoInstallPsFragment("/dood")}

$installed = Install-OooRhinoIfDetected -PreferredVersion $PreferredVersion

Write-Host ""
if (-not $installed) {
  Write-Host "  Doud could not be installed automatically." -ForegroundColor Yellow
  Write-Host "  Close Rhino, then sign in at $AppUrl/dood and re-download." -ForegroundColor Yellow
  exit 1
}

Write-Host "  Doud ready. Open Rhino and Connect (dc)." -ForegroundColor Green
${buddy === "voice" ? `Write-Host "  Doud is in this build. Say hey doud, doud, or dude once Rhino is open." -ForegroundColor Green
${buildDoudMicWindowsHintPsFragment()}` : ""}
Write-Host "  powered by ooo" -ForegroundColor DarkGray
Write-Host ""
`;
}

/** Self-extracting .cmd - double-click; embeds full script (no command-line length limit). */
export function buildEchoSetupCmd(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
  buddy: DoodBuddy = "quiet",
): string {
  const labelVersion = doodSetupLabelVersion(buddy);
  const ps1 = buildFullInstallScript(appUrl, accessToken, preferredVersion, refreshToken, buddy);
  // Guard: Windows PowerShell 5 reads .ps1 as ANSI unless BOM is present; any UTF-8
  // multi-byte char (em-dash, curly quotes) becomes mojibake and can terminate strings.
  if (/[^\x09\x0A\x0D\x20-\x7E]/.test(ps1)) {
    throw new Error(
      "DoodSetup PowerShell payload must be ASCII-only (found non-ASCII). Replace em-dashes/smart quotes.",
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
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt DoodSetup.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('Dood-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/dood and download Doud again.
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
