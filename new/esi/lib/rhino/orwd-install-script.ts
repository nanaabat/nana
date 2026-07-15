/**
 * ORWD Setup — separate from Echo Setup.
 * Recommends Echo for warm memory; does not hard-require Echo to enable ORWD.
 */

import { ORWD_SETUP_VERSION } from "@/lib/rhino/orwd-setup-version";
import { OOO_ORWD_SETUP_CONFIG_BASENAME } from "@/lib/ooo/orwd-setup-model";

export function buildOrwdInstallScript(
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

  return `# ORWD Setup - Esi (requires Echo Setup first)
$ErrorActionPreference = "Stop"
$OrwdSetupVersion = '${ORWD_SETUP_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$PreferredVersion = '${preferredVersion}'
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  ORWD Setup v$OrwdSetupVersion - Esi" -ForegroundColor Cyan
Write-Host "  Enabling ORWD explore (requires Echo)..." -ForegroundColor Cyan
Write-Host ""

function Update-OrwdAuthHeaders {
  $script:AuthHeaders = @{ Authorization = "Bearer $Token" }
}

function Ensure-OrwdAccessToken {
  Update-OrwdAuthHeaders
  try {
    $null = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
    return $true
  } catch {
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch {}
    if ($status -ne 401 -and $status -ne 403) { return $true }
  }
  if (-not $RefreshToken) {
    Write-Host "  Session expired. Sign in at $AppUrl/echo and re-download ORWD Setup." -ForegroundColor Red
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
    Update-OrwdAuthHeaders
    return $true
  } catch {
    Write-Host "  Could not refresh session: $($_.Exception.Message)" -ForegroundColor Red
    return $false
  }
}

if (-not (Ensure-OrwdAccessToken)) { exit 1 }

$esiDir = Join-Path $env:USERPROFILE ".esi"
$installDir = Join-Path $env:ProgramData "Esi\\Echo"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null

$configPath = Join-Path $esiDir "config.json"
$config = @{
  appUrl = $AppUrl
  accessToken = $Token
}
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
  if ($session.ooo_endpoint) { $config.ooo_endpoint = $session.ooo_endpoint }
} catch {}
$config | ConvertTo-Json | Set-Content -Path $configPath -Encoding UTF8
Write-Host "  [OK] Wrote ~/.esi/config.json (CAD auth)" -ForegroundColor Green

function Test-EsiForRhinoInstalled([string]$Major) {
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

$echoLand = [Environment]::GetEnvironmentVariable("OOO_MVP1B", "User")
if ($echoLand -eq "1" -or (Test-EsiForRhinoInstalled "8") -or (Test-EsiForRhinoInstalled "7")) {
  Write-Host "  [OK] Esi for Rhino present - Echo Land available if Echo Setup was run" -ForegroundColor Green
} else {
  Write-Host "  Orwrd alone: cold-start suggest until you also run Echo Setup." -ForegroundColor Yellow
}

$rhinoProc = Get-Process -Name "Rhino" -ErrorAction SilentlyContinue
if ($rhinoProc) {
  Write-Host "  Closing Rhino to refresh Esi for Rhino..." -ForegroundColor Yellow
  $rhinoProc | Stop-Process -Force
  Start-Sleep -Seconds 3
}

# Yak "echo" / echo.retired-* under packages still loads and rewrites PlugIn\\FileName.
function Disable-StaleYakEchoPackage {
  $quarantineRoot = Join-Path $env:LOCALAPPDATA "Esi\\echo-yak-retired"
  New-Item -ItemType Directory -Force -Path $quarantineRoot | Out-Null
  foreach ($Major in @("8", "7")) {
    $pkgRoot = Join-Path $env:APPDATA "McNeel\\Rhinoceros\\packages\\$Major.0"
    if (-not (Test-Path -LiteralPath $pkgRoot)) { continue }
    Get-ChildItem -LiteralPath $pkgRoot -Directory -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -eq "echo" -or $_.Name -like "echo.retired-*" } |
      ForEach-Object {
        $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
        $dest = Join-Path $quarantineRoot ("$($_.Name)-rh$Major-$stamp")
        try {
          if (Test-Path -LiteralPath $dest) {
            Remove-Item -LiteralPath $dest -Recurse -Force -ErrorAction SilentlyContinue
          }
          Move-Item -LiteralPath $_.FullName -Destination $dest -Force
          Write-Host "  [OK] Quarantined Yak $($_.Name) (Rhino $Major)" -ForegroundColor Green
        } catch {
          Write-Host "  [WARN] Could not quarantine Yak $($_.Name) (Rhino $Major): $($_.Exception.Message)" -ForegroundColor Yellow
        }
      }
  }
}
Disable-StaleYakEchoPackage

# Prefer hosted Core from config; clear localhost OOO_API override.
if ($config.ooo_endpoint -and ($config.ooo_endpoint -notmatch "127\\.0\\.0\\.1|localhost")) {
  foreach ($scope in @("User", "Machine")) {
    try {
      $v = [Environment]::GetEnvironmentVariable("OOO_API", $scope)
      if ($v -and ($v -match "127\\.0\\.0\\.1|localhost")) {
        [Environment]::SetEnvironmentVariable("OOO_API", $null, $scope)
        Write-Host "  [OK] Cleared $scope OOO_API localhost override" -ForegroundColor Green
      }
    } catch {}
  }
}

New-Item -ItemType Directory -Force -Path $installDir | Out-Null
$zipPath = Join-Path $env:TEMP ("orwd-rhino-" + [guid]::NewGuid().ToString("n") + ".zip")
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
  reg add "$base\\PlugIn" /v LoadMode /t REG_DWORD /d 0 /f 2>$null | Out-Null
  reg add $base /v LoadMode /t REG_DWORD /d 0 /f 2>$null | Out-Null
  reg add $base /v DirectoryInstall /t REG_DWORD /d 0 /f 2>$null | Out-Null
  reg add "$base\\CommandList" /v OooConnect /t REG_SZ /d "OooConnect" /f 2>$null | Out-Null
  reg add "$base\\CommandList" /v OooNewExplore /t REG_SZ /d "OooNewExplore" /f 2>$null | Out-Null
  reg add "$base\\CommandList" /v OooReturnToMain /t REG_SZ /d "OooReturnToMain" /f 2>$null | Out-Null
  reg add "$base\\CommandList" /v OooSelectHostModel /t REG_SZ /d "OooSelectHostModel" /f 2>$null | Out-Null
}

try {
  # Do not force Echo Land from Orwrd Setup; Echo Setup owns OOO_MVP1B.
} catch {}

try {
  [Environment]::SetEnvironmentVariable("OOO_FORWARD", "1", "User")
  $env:OOO_FORWARD = "1"
  Write-Host "  [OK] Enabled Orwrd explore (OOO_FORWARD=1)" -ForegroundColor Green
} catch {}

$orwdConfig = @{
  setup_model_id = "orwd-setup-r0"
  setup_version = $OrwdSetupVersion
  bundle_id = "OOO-ORWD-r0"
  requires_echo = $false
  recommends_echo = $true
  engine_profile_id = "OOO-ORWD-r0"
  enabled_at = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")
  app_url = $AppUrl
}
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
$orwdConfigPath = Join-Path $esiDir "${OOO_ORWD_SETUP_CONFIG_BASENAME}"
$orwdConfig | ConvertTo-Json | Set-Content -Path $orwdConfigPath -Encoding UTF8
Write-Host "  [OK] Wrote ~/.esi/${OOO_ORWD_SETUP_CONFIG_BASENAME}" -ForegroundColor Green

# Legacy path from early Forward Setup builds
$legacyPath = Join-Path $esiDir "forward-setup.json"
if (Test-Path $legacyPath) { Remove-Item -LiteralPath $legacyPath -Force -ErrorAction SilentlyContinue }

Write-Host ""
Write-Host "  ORWD enabled. Open Rhino, OooConnect, pick an OOO model, then New explore." -ForegroundColor Green
Write-Host ""
`;
}

/** Self-extracting ORWDSetup .cmd */
export function buildOrwdSetupCmd(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
): string {
  const ps1 = buildOrwdInstallScript(appUrl, accessToken, preferredVersion, refreshToken);
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title ORWD Setup v${ORWD_SETUP_VERSION} - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   ORWD Setup v${ORWD_SETUP_VERSION} - Esi
echo   Enables Orwrd explore in Rhino (Echo optional).
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt ORWDSetup.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('ORWDSetup-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   ORWD Setup failed. Re-download from ${appUrl}/models/orwrd
  echo.
  pause
  exit /b 1
)
echo.
echo   Success! Open Rhino and use New explore in the OOO History panel.
echo.
pause
exit /b 0
${payload}
`;
}
