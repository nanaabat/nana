/** One-click Echo/Dood setup for Rhino 7/8 on Windows (authorize + install plugin). */

import { buildEchoProfilePersistPsFragment } from "@/lib/echo/echo-host-profiles";
import {
  ECHO_SETUP_VERSION,
  RHINO_PLUGIN_MARKER_VERSION,
} from "@/lib/rhino/echo-setup-version";
import { buildRhinoInstallPsFragment } from "@/lib/rhino/rhino-install-ps-fragment";

export function buildFullInstallScript(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
): string {
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeToken = accessToken.replace(/'/g, "''");
  const safeRefresh = (refreshToken ?? "").replace(/'/g, "''");
  const refreshLine =
    safeRefresh.length > 0
      ? `$RefreshToken = '${safeRefresh}'`
      : `$RefreshToken = $null`;

  return `# Dood - Esi (auto-install for Rhino)
$ErrorActionPreference = "Stop"
$EchoSetupVersion = '${ECHO_SETUP_VERSION}'
$RhinoPluginMarkerVersion = '${RHINO_PLUGIN_MARKER_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$PreferredVersion = '${preferredVersion}'
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Dood v$EchoSetupVersion" -ForegroundColor Cyan
Write-Host "  Installing Dood for Rhino. Parking permit is the session. Models appear inside Dood." -ForegroundColor Cyan
Write-Host ""

$esiDir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
${buildEchoProfilePersistPsFragment()}
if (-not (Ensure-EchoHostSession)) { exit 1 }

# --- 1. Authorize this PC + fetch Esi cloud endpoint ---
$config = @{
  appUrl = $AppUrl
  accessToken = $Token
}
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) {
    $config.ooo_endpoint = $session.ooo_endpoint
    Write-Host "  Echo cloud: $($session.ooo_endpoint)" -ForegroundColor Cyan
  }
} catch {
  Write-Host "  Note: could not prefetch cloud endpoint (OooConnect will resolve it)" -ForegroundColor Yellow
}
Save-EchoHostProfile $config $AppUrl
if ($RefreshToken) {
  Write-Host "  [OK] refreshToken saved - Rhino can renew session after long idle" -ForegroundColor Green
} else {
  Write-Host "  [WARN] No refreshToken in this download - parking permit still applies after first link. If Connect fails, download Dood from $AppUrl/dood." -ForegroundColor Yellow
  Write-Host "         Sign in at $AppUrl/dood and re-download while the browser session is active." -ForegroundColor Yellow
}
try {
  [Environment]::SetEnvironmentVariable("OOO_MVP1B", "1", "User")
  $env:OOO_MVP1B = "1"
  Write-Host "  [OK] Enabled timeline travel (Land + merge)" -ForegroundColor Green
} catch {}

# Never leave a localhost OOO_API override when Esi wrote a hosted Core URL.
if ($config.ooo_endpoint -and ($config.ooo_endpoint -notmatch "127\\.0\\.0\\.1|localhost")) {
  foreach ($scope in @("User", "Machine")) {
    try {
      $v = [Environment]::GetEnvironmentVariable("OOO_API", $scope)
      if ($v -and ($v -match "127\\.0\\.0\\.1|localhost")) {
        [Environment]::SetEnvironmentVariable("OOO_API", $null, $scope)
        Write-Host "  [OK] Cleared $scope OOO_API localhost override (using hosted Core)" -ForegroundColor Green
      }
    } catch {}
  }
}

${buildRhinoInstallPsFragment("/dood")}

$installed = Install-OooRhinoIfDetected -PreferredVersion $PreferredVersion

Write-Host ""
if (-not $installed) {
  $fallbackDir = Get-EchoRhinoInstallDir $PreferredVersion
  Write-Host "  Dood could not be installed automatically." -ForegroundColor Yellow
  Write-Host "  Manual fallback: open Rhino and drag Ooo.Rhino.rhp from:" -ForegroundColor Yellow
  Write-Host "  $fallbackDir" -ForegroundColor Yellow
  Write-Host "  Or sign in at $AppUrl/dood and re-download Dood." -ForegroundColor Yellow
  exit 1
}

Write-Host "  Done! Open Rhino and run: OooVersion" -ForegroundColor Green
Write-Host "  Expect Plugin: v$RhinoPluginMarkerVersion (then OooConnect on a saved .3dm)." -ForegroundColor Green
Write-Host "  Saves sync to Esi cloud - view your timeline on the Echo tab." -ForegroundColor Green
Write-Host ""
`;
}

/** Self-extracting .cmd - double-click; embeds full script (no command-line length limit). */
export function buildEchoSetupCmd(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
): string {
  const ps1 = buildFullInstallScript(appUrl, accessToken, preferredVersion, refreshToken);
  // Guard: Windows PowerShell 5 reads .ps1 as ANSI unless BOM is present; any UTF-8
  // multi-byte char (em-dash, curly quotes) becomes mojibake and can terminate strings.
  if (/[^\x09\x0A\x0D\x20-\x7E]/.test(ps1)) {
    throw new Error(
      "EchoSetup PowerShell payload must be ASCII-only (found non-ASCII). Replace em-dashes/smart quotes.",
    );
  }
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Dood v${ECHO_SETUP_VERSION}
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Dood v${ECHO_SETUP_VERSION}
echo   Installing Dood for Rhino - please wait...
echo   Fast path: download + registry (Rhino opens only if needed).
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt EchoSetup.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('Dood-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/dood and download Dood again.
  echo   Or open Rhino and drag Ooo.Rhino.rhp from:
  echo   %%ProgramData%%\\McNeel\\Rhinoceros\\8.0\\Plug-ins\\Ooo Echo
  echo.
  pause
  exit /b 1
)
echo.
echo   Success! Open Rhino, open a saved .3dm, and run OooConnect
echo.
pause
exit /b 0
${payload}
`;
}
