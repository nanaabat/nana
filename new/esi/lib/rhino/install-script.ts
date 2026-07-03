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
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
$PreferredVersion = '${preferredVersion}'

Write-Host ""
Write-Host "  Echo Setup - Esi" -ForegroundColor Cyan
Write-Host "  Installing Echo for Rhino..." -ForegroundColor Cyan
Write-Host ""

# --- 1. Authorize this PC ---
$esiDir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
@{
  appUrl = $AppUrl
  accessToken = $Token
} | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "config.json") -Encoding UTF8
Write-Host "  [OK] Authorized this PC" -ForegroundColor Green

# --- 2. Close Rhino if running (plugin DLLs lock on Windows) ---
$rhinoProc = Get-Process -Name "Rhino" -ErrorAction SilentlyContinue
if ($rhinoProc) {
  Write-Host "  Closing Rhino so Echo can install..." -ForegroundColor Yellow
  $rhinoProc | Stop-Process -Force
  Start-Sleep -Seconds 3
}

$headers = @{ Authorization = "Bearer $Token" }
$pf = $env:ProgramFiles
$pf86 = \${env:ProgramFiles(x86)}

function Test-EchoPluginInstalled([string]$Major) {
  $root = "HKCU:\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins"
  if (-not (Test-Path $root)) { return $false }
  try {
    $hits = reg query $root /s 2>$null | Select-String -Pattern "OooConnect"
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
  $persistRhp = Join-Path $esiDir "Ooo.Rhino.rhp"
  $downloadUrl = "$AppUrl/api/rhino/download?version=$ApiVersion&format=rhp"

  try {
    Invoke-WebRequest -Uri $downloadUrl -Headers $headers -OutFile $persistRhp -UseBasicParsing
  } catch {
    Write-Host "  Failed to download plugin for $Label" -ForegroundColor Red
    Write-Host "  $($_.Exception.Message)" -ForegroundColor Red
    return $false
  }

  if (-not (Test-Path $persistRhp)) {
    Write-Host "  Plugin file missing after download" -ForegroundColor Red
    return $false
  }

  # Rhino macro: parentheses for paths (not nested quotes). Exit when done.
  $macroPath = "($persistRhp)"
  $scriptArg = "_-PlugInManager _Install $macroPath _Enter _Enter _-Exit"
  Write-Host "  Running Rhino installer..." -ForegroundColor Cyan

  $proc = Start-Process -FilePath $RhinoExe -ArgumentList @("/nosplash", "/runscript=$scriptArg") -PassThru -Wait
  Start-Sleep -Seconds 2

  if (Test-EchoPluginInstalled $Major) {
    Write-Host "  [OK] Echo installed for $Label (OooConnect available)" -ForegroundColor Green
    return $true
  }

  Write-Host "  Rhino opened but Echo did not register — trying Options load..." -ForegroundColor Yellow
  $loadArg = "_-Options _Plugins _Load $macroPath _Enter _-Exit"
  Start-Process -FilePath $RhinoExe -ArgumentList @("/nosplash", "/runscript=$loadArg") -PassThru -Wait | Out-Null
  Start-Sleep -Seconds 2

  if (Test-EchoPluginInstalled $Major) {
    Write-Host "  [OK] Echo installed for $Label" -ForegroundColor Green
    return $true
  }

  Write-Host "  Could not verify Echo in $Label" -ForegroundColor Red
  return $false
}

$targets = @(
  @{ Label = "Rhino 8"; Exe = Join-Path $pf "Rhino 8\\System\\Rhino.exe"; Ver = "8"; Major = "8" },
  @{ Label = "Rhino 8 (x86)"; Exe = Join-Path $pf86 "Rhino 8\\System\\Rhino.exe"; Ver = "8"; Major = "8" },
  @{ Label = "Rhino 7"; Exe = Join-Path $pf "Rhino 7\\System\\Rhino.exe"; Ver = "7"; Major = "7" },
  @{ Label = "Rhino 7 (x86)"; Exe = Join-Path $pf86 "Rhino 7\\System\\Rhino.exe"; Ver = "7"; Major = "7" }
)

$ordered = @(
  $targets | Where-Object { $_.Ver -eq $PreferredVersion },
  $targets | Where-Object { $_.Ver -ne $PreferredVersion }
) | ForEach-Object { $_ }

$installed = $false
foreach ($t in $ordered) {
  foreach ($row in $t) {
    if ($installed) { break }
    if (Install-EchoForRhino -Label $row.Label -RhinoExe $row.Exe -ApiVersion $row.Ver -Major $row.Major) {
      $installed = $true
    }
  }
}

Write-Host ""
if (-not $installed) {
  Write-Host "  Echo could not be installed automatically." -ForegroundColor Yellow
  Write-Host "  Manual fallback: double-click $esiDir\\Ooo.Rhino.rhp in Rhino." -ForegroundColor Yellow
  Write-Host "  Or sign in again at $AppUrl/echo and re-download Echo Setup." -ForegroundColor Yellow
  exit 1
}

Write-Host "  Done! Open Rhino, open a saved .3dm, and run: OooConnect" -ForegroundColor Green
Write-Host ""
`;
}

function toPowerShellEncodedCommand(script: string): string {
  return Buffer.from(script, "utf16le").toString("base64");
}

/** Single double-click .cmd — runs install script with no separate files. */
export function buildEchoSetupCmd(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
): string {
  const encoded = toPowerShellEncodedCommand(
    buildFullInstallScript(appUrl, accessToken, preferredVersion),
  );
  return `@echo off
title Echo Setup - Esi
echo.
echo   Echo Setup - Esi
echo   Authorizing this PC and installing Echo in Rhino.
echo   Rhino will open briefly, install the plugin, then close.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${encoded}
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/echo and download Echo Setup again.
  echo   Or double-click %%USERPROFILE%%\\.esi\\Ooo.Rhino.rhp inside Rhino.
  echo.
  pause
  exit /b 1
)
echo.
echo   Next: open Rhino, open a saved .3dm file, and run OooConnect
echo.
pause
`;
}
