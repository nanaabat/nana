/**
 * OOO Setup - CAD auth + Esi for Rhino + enable entitled products (server-embedded list).
 */

import { OOO_SETUP_CONFIG_BASENAME, OOO_SETUP_VERSION } from "@/lib/ooo/ooo-setup-model";
import type { OooProductSku } from "@/lib/ooo/product-capabilities";

export function buildOooInstallScript(
  appUrl: string,
  accessToken: string,
  enableProducts: readonly OooProductSku[],
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
): string {
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeToken = accessToken.replace(/'/g, "''");
  const safeRefresh = (refreshToken ?? "").replace(/'/g, "''");
  const productsPs = enableProducts.map((p) => `'${p}'`).join(",");
  const refreshLine =
    safeRefresh.length > 0
      ? `$RefreshToken = '${safeRefresh}'`
      : `$RefreshToken = $null`;

  return `# OOO Setup - Esi (CAD auth + entitled models)
$ErrorActionPreference = "Stop"
$OooSetupVersion = '${OOO_SETUP_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$PreferredVersion = '${preferredVersion}'
$EnableProducts = @(${productsPs})
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  OOO Setup v$OooSetupVersion - Esi" -ForegroundColor Cyan
Write-Host "  Installing Esi for Rhino and enabling: $($EnableProducts -join ', ')" -ForegroundColor Cyan
Write-Host ""

function Update-OooAuthHeaders {
  $script:AuthHeaders = @{ Authorization = "Bearer $Token" }
}

function Ensure-OooAccessToken {
  Update-OooAuthHeaders
  try {
    $null = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
    return $true
  } catch {
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch {}
    if ($status -ne 401 -and $status -ne 403) { return $true }
  }
  if (-not $RefreshToken) {
    Write-Host "  Session expired. Sign in at $AppUrl/models/ooo and re-download OOO Setup." -ForegroundColor Red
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
    Update-OooAuthHeaders
    return $true
  } catch {
    Write-Host "  Could not refresh session: $($_.Exception.Message)" -ForegroundColor Red
    return $false
  }
}

if (-not (Ensure-OooAccessToken)) { exit 1 }

$esiDir = Join-Path $env:USERPROFILE ".esi"
$installDir = Join-Path $env:ProgramData "Esi\\Echo"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null

$config = @{
  appUrl = $AppUrl
  accessToken = $Token
}
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) { $config.ooo_endpoint = $session.ooo_endpoint }
} catch {}
$configPath = Join-Path $esiDir "config.json"
$config | ConvertTo-Json | Set-Content -Path $configPath -Encoding UTF8
Write-Host "  [OK] Wrote ~/.esi/config.json (CAD auth)" -ForegroundColor Green

$rhinoProc = Get-Process -Name "Rhino" -ErrorAction SilentlyContinue
if ($rhinoProc) {
  Write-Host "  Closing Rhino to refresh Esi for Rhino..." -ForegroundColor Yellow
  $rhinoProc | Stop-Process -Force
  Start-Sleep -Seconds 3
}

New-Item -ItemType Directory -Force -Path $installDir | Out-Null
$zipPath = Join-Path $env:TEMP ("ooo-rhino-" + [guid]::NewGuid().ToString("n") + ".zip")
$downloadUrl = "$AppUrl/api/rhino/download?version=$PreferredVersion&format=zip"
try {
  Write-Host "  Downloading Esi for Rhino..." -ForegroundColor Cyan
  Invoke-WebRequest -Uri $downloadUrl -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
  if (Test-Path $installDir) {
    Get-ChildItem $installDir -Force | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  }
  New-Item -ItemType Directory -Force -Path $installDir | Out-Null
  Expand-Archive -Path $zipPath -DestinationPath $installDir -Force
} catch {
  Write-Host "  Host install failed: $($_.Exception.Message)" -ForegroundColor Red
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
  reg add "$base\\CommandList" /v OooNewExplore /t REG_SZ /d "OooNewExplore" /f 2>$null | Out-Null
}
Write-Host "  [OK] Esi for Rhino registered" -ForegroundColor Green

$now = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")

if ($EnableProducts -contains "echo") {
  try {
    [Environment]::SetEnvironmentVariable("OOO_MVP1B", "1", "User")
    $env:OOO_MVP1B = "1"
    Write-Host "  [OK] Enabled Echo (OOO_MVP1B=1)" -ForegroundColor Green
  } catch {}
}
if ($EnableProducts -contains "orwd") {
  try {
    [Environment]::SetEnvironmentVariable("OOO_FORWARD", "1", "User")
    $env:OOO_FORWARD = "1"
    Write-Host "  [OK] Enabled Orwrd (OOO_FORWARD=1)" -ForegroundColor Green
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
    Write-Host "  [OK] Enabled Mist (OOO_MIST=1)" -ForegroundColor Green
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
    Write-Host "  [OK] Enabled Inum (OOO_INUM=1)" -ForegroundColor Green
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
  enabled_at = $now
  app_url = $AppUrl
}
$oooConfig | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "${OOO_SETUP_CONFIG_BASENAME}") -Encoding UTF8
Write-Host "  [OK] Wrote ~/.esi/${OOO_SETUP_CONFIG_BASENAME}" -ForegroundColor Green

Write-Host ""
Write-Host "  OOO ready. Open Rhino, OooConnect, then pick a model in the OOO model switcher." -ForegroundColor Green
Write-Host ""
`;
}

export function buildOooSetupCmd(
  appUrl: string,
  accessToken: string,
  enableProducts: readonly OooProductSku[],
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
): string {
  const ps1 = buildOooInstallScript(
    appUrl,
    accessToken,
    enableProducts,
    preferredVersion,
    refreshToken,
  );
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title OOO Setup v${OOO_SETUP_VERSION} - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   OOO Setup v${OOO_SETUP_VERSION} - Esi
echo   Installs Esi for Rhino and all entitled models for this account.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt OOOSetup.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('OOOSetup-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   OOO Setup failed. Sign in at ${appUrl}/models/ooo and re-download.
  echo.
  pause
  exit /b 1
)
echo.
echo   Success! Open Rhino, connect, and switch OOO models as needed.
echo.
pause
exit /b 0
${payload}
`;
}
