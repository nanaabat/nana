/** One-click Dood setup for Illustrator (authorize once, mint device permit, install CEP panel). */

import { ILLUSTRATOR_ECHO_SETUP_VERSION } from "@/lib/illustrator/echo-setup-version";
import { ILLUSTRATOR_PLUGIN_INSTALL_PS } from "@/lib/illustrator/install-plugin-powershell";
import { buildDoudBuddyStampPsFragment } from "@/lib/echo/doud-buddy-stamp";
import { buildDoudMicWindowsHintPsFragment } from "@/lib/echo/doud-mic-windows-hint";
import { buildDoudUxConsentPsFragment } from "@/lib/echo/doud-ux-consent-stamp";
import { buildEchoProfilePersistPsFragment } from "@/lib/echo/echo-host-profiles";
import type { DoodBuddy } from "@/lib/rhino/echo-setup-version";

export function buildIllustratorFullInstallScript(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
  buddy: DoodBuddy = "quiet",
): string {
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeToken = accessToken.replace(/'/g, "''");
  const safeRefresh = (refreshToken ?? "").replace(/'/g, "''");
  const refreshLine =
    safeRefresh.length > 0
      ? `$RefreshToken = '${safeRefresh}'`
      : `$RefreshToken = $null`;

  return `# Dood Setup - Illustrator - Esi
$ErrorActionPreference = "Stop"
$EchoSetupVersion = '${ILLUSTRATOR_ECHO_SETUP_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Dood Setup Illustrator v$EchoSetupVersion - Esi" -ForegroundColor Cyan
Write-Host "  Authorize + install the Dood panel (opens with Illustrator)" -ForegroundColor Cyan
${buddy === "voice" ? buildDoudMicWindowsHintPsFragment() : `Write-Host ""`}

$esiDir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
${buildDoudBuddyStampPsFragment(buddy)}
${buildDoudUxConsentPsFragment("install_illustrator")}
${buildEchoProfilePersistPsFragment()}
if (-not (Ensure-EchoHostSession)) { exit 1 }

$config = @{ appUrl = $AppUrl; accessToken = $Token }
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) {
    $config.ooo_endpoint = $session.ooo_endpoint
    Write-Host "  Dood cloud: $($session.ooo_endpoint)" -ForegroundColor Cyan
  }
} catch {
  Write-Host "  Note: could not read ooo_endpoint from session" -ForegroundColor Yellow
}
Save-EchoHostProfile $config $AppUrl

${ILLUSTRATOR_PLUGIN_INSTALL_PS}

if (-not (Install-EchoIllustratorPlugin)) { exit 1 }
${buddy === "voice" ? `Write-Host "  Doud is in this build. In the Dood panel say hey doud, doud, or dude." -ForegroundColor Green
${buildDoudMicWindowsHintPsFragment()}` : `Write-Host ""`}
`;
}

export function buildIllustratorEchoSetupCmd(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
  buddy: DoodBuddy = "quiet",
): string {
  const ps1 = buildIllustratorFullInstallScript(appUrl, accessToken, refreshToken, buddy);
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Dood Setup Illustrator v${ILLUSTRATOR_ECHO_SETUP_VERSION}${buddy === "voice" ? " + Doud" : ""} - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Dood Setup Illustrator v${ILLUSTRATOR_ECHO_SETUP_VERSION}${buddy === "voice" ? " + Doud (voice buddy)" : ""}
echo   Authorize + install the Dood panel - please wait...
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); $p = Join-Path $env:TEMP ('EchoSetup-IL-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/dood and download again.
  pause
  exit /b 1
)
echo.
echo   Success! Restart Illustrator. Dood opens by itself (or Window - Extensions - Dood).
pause
${payload}
`;
}
