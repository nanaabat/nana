/**
 * Mist Setup - separate from Echo Setup.
 * Requires Echo Setup (Rhino plugin + vault bind); enables Mist canvas collab.
 */

import { MIST_SETUP_VERSION } from "@/lib/rhino/mist-setup-version";
import { OOO_MIST_SETUP_CONFIG_BASENAME } from "@/lib/ooo/mist-setup-model";

export function buildMistInstallScript(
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

  return `# Mist Setup - Esi (requires Echo Setup first)
$ErrorActionPreference = "Stop"
$MistSetupVersion = '${MIST_SETUP_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$PreferredVersion = '${preferredVersion}'
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Mist Setup v$MistSetupVersion - Esi" -ForegroundColor Cyan
Write-Host "  Enabling Mist canvas collab (requires Echo plugin)..." -ForegroundColor Cyan
Write-Host ""

function Update-MistAuthHeaders {
  $script:AuthHeaders = @{ Authorization = "Bearer $Token" }
}

function Ensure-MistAccessToken {
  Update-MistAuthHeaders
  try {
    $null = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
    return $true
  } catch {
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch {}
    if ($status -ne 401 -and $status -ne 403) { return $true }
  }
  if (-not $RefreshToken) {
    Write-Host "  Session expired. Sign in at $AppUrl/models/mist and re-download Mist Setup." -ForegroundColor Red
    return $false
  }
  Write-Host "  Refreshing Esi session..." -ForegroundColor Yellow
  try {
    $body = @{ refresh_token = $RefreshToken } | ConvertTo-Json
    $refreshed = Invoke-RestMethod -Method Post -Uri "$AppUrl/api/desktop/auth/refresh" -Body $body -ContentType "application/json" -UseBasicParsing -TimeoutSec 45
    if (-not $refreshed.token) { throw "refresh returned no token" }
    $script:Token = $refreshed.token
    $Token = $script:Token
    if ($refreshed.refresh_token) { $script:RefreshToken = $refreshed.refresh_token; $RefreshToken = $script:RefreshToken }
    Update-MistAuthHeaders
    return $true
  } catch {
    Write-Host "  Could not refresh session: $($_.Exception.Message)" -ForegroundColor Red
    return $false
  }
}

if (-not (Ensure-MistAccessToken)) { exit 1 }

$esiDir = Join-Path $env:USERPROFILE ".esi"
$configPath = Join-Path $esiDir "config.json"
if (-not (Test-Path $configPath)) {
  Write-Host "  Echo Setup required first - run EchoSetup from $AppUrl/echo" -ForegroundColor Red
  exit 1
}

$installDir = Join-Path $env:ProgramData "Esi\\Echo"
$pf = $env:ProgramFiles
$pf86 = \${env:ProgramFiles(x86)}

function Test-EchoPluginInstalled([string]$Major) {
  try {
    $guid = "4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b"
    $plugKey = "HKCU\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$guid"
    $cmdOut = reg query "$plugKey\\CommandList" /v OooConnect 2>$null
    if (-not $cmdOut) { return $false }
    $fileOut = reg query "$plugKey\\PlugIn" /v FileName 2>$null
    if (-not $fileOut) { return $false }
    $file = ($fileOut | Select-String "FileName" | ForEach-Object { ($_ -split "REG_SZ", 2)[1].Trim() })
    return [bool]($file -and (Test-Path -LiteralPath $file))
  } catch { return $false }
}

$echoOk = (Test-EchoPluginInstalled "8") -or (Test-EchoPluginInstalled "7")
if (-not $echoOk) {
  Write-Host "  Echo plugin not found. Run EchoSetup from $AppUrl/echo first." -ForegroundColor Red
  exit 1
}
Write-Host "  [OK] Echo plugin detected" -ForegroundColor Green

$rhinoProc = Get-Process -Name "Rhino" -ErrorAction SilentlyContinue
if ($rhinoProc) {
  Write-Host "  Closing Rhino to refresh plugin..." -ForegroundColor Yellow
  $rhinoProc | Stop-Process -Force
  Start-Sleep -Seconds 3
}

New-Item -ItemType Directory -Force -Path $installDir | Out-Null
$zipPath = Join-Path $env:TEMP ("mist-rhino-" + [guid]::NewGuid().ToString("n") + ".zip")
$downloadUrl = "$AppUrl/api/rhino/download?version=$PreferredVersion&format=zip"
try {
  Write-Host "  Downloading latest plugin bundle..." -ForegroundColor Cyan
  Invoke-WebRequest -Uri $downloadUrl -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
  if (Test-Path $installDir) {
    Get-ChildItem $installDir -Force | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  }
  New-Item -ItemType Directory -Force -Path $installDir | Out-Null
  Expand-Archive -Path $zipPath -DestinationPath $installDir -Force
} catch {
  Write-Host "  Plugin refresh failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally {
  Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
}

Get-ChildItem $installDir -File | Where-Object { $_.Extension -in ".rhp", ".dll" } | ForEach-Object {
  try { Unblock-File -LiteralPath $_.FullName -ErrorAction SilentlyContinue } catch {}
}

foreach ($Major in @("8", "7")) {
  $guid = "4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b"
  $rhp = Join-Path $installDir "Ooo.Rhino.rhp"
  if (-not (Test-Path -LiteralPath $rhp)) { continue }
  $base = "HKCU\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$guid"
  reg add "$base\\PlugIn" /v FileName /t REG_SZ /d "$rhp" /f 2>$null | Out-Null
  reg add "$base\\CommandList" /v OooConnect /t REG_SZ /d "OooConnect" /f 2>$null | Out-Null
  reg add "$base\\CommandList" /v OooSelectHostModel /t REG_SZ /d "OooSelectHostModel" /f 2>$null | Out-Null
  reg add "$base\\CommandList" /v OooMistSelfTest /t REG_SZ /d "OooMistSelfTest" /f 2>$null | Out-Null
}

try {
  [Environment]::SetEnvironmentVariable("OOO_MIST", "1", "User")
  $env:OOO_MIST = "1"
  Write-Host "  [OK] Enabled Mist collab (OOO_MIST=1)" -ForegroundColor Green
} catch {}

$mistConfig = @{
  setup_model_id = "mist-setup-r0"
  setup_version = $MistSetupVersion
  bundle_id = "OOO-MIST-r0"
  requires_echo = $true
  recommends_echo = $true
  engine_profile_id = "OOO-MIST-r0"
  enabled_at = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")
  app_url = $AppUrl
}
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
$mistConfigPath = Join-Path $esiDir "${OOO_MIST_SETUP_CONFIG_BASENAME}"
$mistConfig | ConvertTo-Json | Set-Content -Path $mistConfigPath -Encoding UTF8
Write-Host "  [OK] Wrote ~/.esi/${OOO_MIST_SETUP_CONFIG_BASENAME}" -ForegroundColor Green

Write-Host ""
Write-Host "  Mist enabled. Open Rhino, OooConnect, pick Mist (or a combo) in the host model switcher." -ForegroundColor Green
Write-Host "  History panel: Open canvas, Link part, Edit / Follow." -ForegroundColor Green
Write-Host ""
`;
}

export function buildMistSetupCmd(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
): string {
  const ps1 = buildMistInstallScript(appUrl, accessToken, preferredVersion, refreshToken);
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Mist Setup v${MIST_SETUP_VERSION} - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Mist Setup v${MIST_SETUP_VERSION} - Esi
echo   Requires Echo Setup first - enables Mist canvas in Rhino.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt MistSetup.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('MistSetup-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Mist Setup failed. Run Echo Setup first, then re-download from ${appUrl}/models/mist
  echo.
  pause
  exit /b 1
)
echo.
echo   Success! Open Rhino, connect, and use Open canvas in the OOO History panel.
echo.
pause
exit /b 0
${payload}
`;
}
