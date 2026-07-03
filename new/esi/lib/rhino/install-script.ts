/** One-click Echo setup for Rhino 7/8 on Windows (authorize + install plugin). */

export function buildFullInstallScript(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
): string {
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeToken = accessToken.replace(/'/g, "''");

  return `# Echo Setup - Esi (auto-install for Rhino)
$ErrorActionPreference = "Stop"
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
$PreferredVersion = '${preferredVersion}'

Write-Host ""
Write-Host "  Echo Setup - Esi" -ForegroundColor Cyan
Write-Host "  Installing Echo for Rhino..." -ForegroundColor Cyan
Write-Host ""

# --- 1. Authorize this PC + fetch Esi cloud endpoint ---
$esiDir = Join-Path $env:USERPROFILE ".esi"
$installDir = Join-Path $env:ProgramData "Esi\\Echo"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
$headers = @{ Authorization = "Bearer $Token" }
$config = @{
  appUrl = $AppUrl
  accessToken = $Token
}
try {
  $session = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $headers -UseBasicParsing
  if ($session.ooo_endpoint) {
    $config.ooo_endpoint = $session.ooo_endpoint
    Write-Host "  Echo cloud: $($session.ooo_endpoint)" -ForegroundColor Cyan
  }
} catch {
  Write-Host "  Note: could not prefetch cloud endpoint (OooConnect will resolve it)" -ForegroundColor Yellow
}
$config | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "config.json") -Encoding UTF8
Write-Host "  [OK] Authorized this PC for Esi sync" -ForegroundColor Green

# --- 2. Close Rhino if running (plugin DLLs lock on Windows) ---
$rhinoProc = Get-Process -Name "Rhino" -ErrorAction SilentlyContinue
if ($rhinoProc) {
  Write-Host "  Closing Rhino so Echo can install..." -ForegroundColor Yellow
  $rhinoProc | Stop-Process -Force
  Start-Sleep -Seconds 3
}

$pf = $env:ProgramFiles
$pf86 = \${env:ProgramFiles(x86)}

function Test-ValidPluginBundle([string]$Dir) {
  $rhp = Join-Path $Dir "Ooo.Rhino.rhp"
  $client = Join-Path $Dir "Ooo.Client.dll"
  if (-not (Test-Path $rhp)) { return $false }
  if (-not (Test-Path $client)) { return $false }
  $b = [IO.File]::ReadAllBytes($rhp)
  if ($b.Length -lt 50000) { return $false }
  if ($b[0] -eq 0x7B) { return $false }
  return ($b[0] -eq 0x4D -and $b[1] -eq 0x5A)
}

function Test-EchoPluginInstalled([string]$Major) {
  try {
    $hits = reg query "HKCU\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins" /s 2>$null |
      Select-String -Pattern "OooConnect"
    return [bool]$hits
  } catch {
    return $false
  }
}

function Install-EchoForRhino {
  param(
    [string]$Label,
    [string]$RhinoExe,
    [string]$ApiVersion,
    [string]$Major
  )
  if (-not (Test-Path $RhinoExe)) { return $false }

  Write-Host "  Installing Echo for $Label..." -ForegroundColor Cyan
  New-Item -ItemType Directory -Force -Path $installDir | Out-Null
  if (Test-Path $installDir) {
    Get-ChildItem $installDir -Force | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  }
  New-Item -ItemType Directory -Force -Path $installDir | Out-Null

  $zipPath = Join-Path $env:TEMP ("echo-rhino-" + [guid]::NewGuid().ToString("n") + ".zip")
  $downloadUrl = "$AppUrl/api/rhino/download?version=$ApiVersion&format=zip"

  try {
    Invoke-WebRequest -Uri $downloadUrl -Headers $headers -OutFile $zipPath -UseBasicParsing
    Expand-Archive -Path $zipPath -DestinationPath $installDir -Force
  } catch {
    Write-Host "  Failed to download plugin bundle for $Label" -ForegroundColor Red
    Write-Host "  $($_.Exception.Message)" -ForegroundColor Red
    return $false
  } finally {
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
  }

  if (-not (Test-ValidPluginBundle $installDir)) {
    Write-Host "  Invalid plugin bundle (need Ooo.Rhino.rhp + Ooo.Client.dll together)" -ForegroundColor Red
    return $false
  }

  Get-ChildItem $installDir -File | Where-Object { $_.Extension -in ".rhp", ".dll" } | ForEach-Object {
    try { Unblock-File -LiteralPath $_.FullName -ErrorAction SilentlyContinue } catch {}
  }

  $rhp = Join-Path $installDir "Ooo.Rhino.rhp"
  Copy-Item $rhp (Join-Path $esiDir "Ooo.Rhino.rhp") -Force -ErrorAction SilentlyContinue

  Write-Host "  Registering Echo with Rhino (full plugin bundle)..." -ForegroundColor Cyan

  # Method 1: open .rhp with Rhino (same as double-click when all DLLs are beside it)
  try {
    $open = Start-Process -FilePath $rhp -PassThru -ErrorAction Stop
    if ($open) { $open.WaitForExit(180000) }
  } catch {}

  Start-Sleep -Seconds 2
  if (Test-EchoPluginInstalled $Major) {
    Write-Host "  [OK] Echo installed for $Label (OooConnect available)" -ForegroundColor Green
    return $true
  }

  # Method 2: Options > Plug-ins > Install (McNeel-supported macro)
  Write-Host "  Loading via Rhino plug-in manager..." -ForegroundColor Yellow
  $loadArg = "_-Options _Plugins _Load $rhp _Enter _-Exit"
  Start-Process -FilePath $RhinoExe -ArgumentList @("/nosplash", "/runscript=$loadArg") -PassThru -Wait | Out-Null
  Start-Sleep -Seconds 2

  if (Test-EchoPluginInstalled $Major) {
    Write-Host "  [OK] Echo installed for $Label" -ForegroundColor Green
    return $true
  }

  Write-Host "  Could not verify Echo in $Label" -ForegroundColor Red
  Write-Host "  Manual: open Rhino, run _PlugInManager, Install -> $rhp" -ForegroundColor Yellow
  return $false
}

$targets = @(
  @{ Label = "Rhino 8"; Exe = Join-Path $pf "Rhino 8\\System\\Rhino.exe"; Ver = "8"; Major = "8" },
  @{ Label = "Rhino 8 (x86)"; Exe = Join-Path $pf86 "Rhino 8\\System\\Rhino.exe"; Ver = "8"; Major = "8" },
  @{ Label = "Rhino 7"; Exe = Join-Path $pf "Rhino 7\\System\\Rhino.exe"; Ver = "7"; Major = "7" },
  @{ Label = "Rhino 7 (x86)"; Exe = Join-Path $pf86 "Rhino 7\\System\\Rhino.exe"; Ver = "7"; Major = "7" }
)

$first = @($targets | Where-Object { $_.Ver -eq $PreferredVersion })
$rest = @($targets | Where-Object { $_.Ver -ne $PreferredVersion })

$installed = $false
foreach ($row in ($first + $rest)) {
  if ($installed) { break }
  if (Install-EchoForRhino -Label $row.Label -RhinoExe $row.Exe -ApiVersion $row.Ver -Major $row.Major) {
    $installed = $true
  }
}

Write-Host ""
if (-not $installed) {
  Write-Host "  Echo could not be installed automatically." -ForegroundColor Yellow
  Write-Host "  Manual fallback: open Rhino -> _PlugInManager -> Install ->" -ForegroundColor Yellow
  Write-Host "  $installDir\\Ooo.Rhino.rhp (keep all .dll files in that folder)" -ForegroundColor Yellow
  Write-Host "  Or sign in again at $AppUrl/echo and re-download Echo Setup." -ForegroundColor Yellow
  exit 1
}

Write-Host "  Done! Open Rhino, open a saved .3dm, and run: OooConnect" -ForegroundColor Green
Write-Host "  Saves sync to Esi cloud - view your timeline on the Echo tab." -ForegroundColor Green
Write-Host ""
`;

}

/** Self-extracting .cmd — double-click; embeds full script (no command-line length limit). */
export function buildEchoSetupCmd(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
): string {
  const ps1 = buildFullInstallScript(appUrl, accessToken, preferredVersion);
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Echo Setup - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Echo Setup - Esi
echo   Installing Echo for Rhino - please wait...
echo   Rhino will open briefly, install the plugin, then close.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt EchoSetup.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('EchoSetup-' + [guid]::NewGuid().ToString('n') + '.ps1'); [IO.File]::WriteAllText($p, [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload))); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/echo and download Echo Setup again.
  echo   Or open Rhino and double-click %%USERPROFILE%%\\.esi\\Ooo.Rhino.rhp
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
