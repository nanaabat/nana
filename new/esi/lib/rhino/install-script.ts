/** One-click Echo setup for Rhino 7/8 on Windows (authorize + install plugin). */

export function buildFullInstallScript(appUrl: string, accessToken: string): string {
  const safeUrl = appUrl.replace(/'/g, "''");
  const safeToken = accessToken.replace(/'/g, "''");

  return `# Echo Setup - Esi (auto-install for Rhino)
$ErrorActionPreference = "Stop"
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'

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
  Start-Sleep -Seconds 2
}

$headers = @{ Authorization = "Bearer $Token" }
$tempRoot = Join-Path $env:TEMP ("echo-rhino-" + [guid]::NewGuid().ToString("n"))
New-Item -ItemType Directory -Force -Path $tempRoot | Out-Null

function Install-EchoForRhino {
  param(
    [string]$Label,
    [string]$RhinoExe,
    [string]$ApiVersion
  )
  if (-not (Test-Path $RhinoExe)) { return $false }

  Write-Host "  Installing Echo for $Label..." -ForegroundColor Cyan
  $rhpPath = Join-Path $tempRoot "Ooo.Rhino.rhp"
  $downloadUrl = "$AppUrl/api/rhino/download?version=$ApiVersion&format=rhp"

  try {
    Invoke-WebRequest -Uri $downloadUrl -Headers $headers -OutFile $rhpPath -UseBasicParsing
  } catch {
    Write-Host "  Skip $Label - download failed" -ForegroundColor Yellow
    return $false
  }

  if (-not (Test-Path $rhpPath)) {
    Write-Host "  Skip $Label - plugin file missing" -ForegroundColor Yellow
    return $false
  }

  $quotedRhp = '"' + $rhpPath + '"'
  $scriptArg = "_-PlugInManager _Install $quotedRhp _Enter _Enter"
  & $RhinoExe /nosplash /runscript=$scriptArg
  Write-Host "  [OK] Echo installed for $Label" -ForegroundColor Green
  return $true
}

$installed = $false
$pf = $env:ProgramFiles
$pf86 = \${env:ProgramFiles(x86)}

$targets = @(
  @{ Label = "Rhino 8"; Exe = Join-Path $pf "Rhino 8\\System\\Rhino.exe"; Ver = "8" },
  @{ Label = "Rhino 8 (x86)"; Exe = Join-Path $pf86 "Rhino 8\\System\\Rhino.exe"; Ver = "8" },
  @{ Label = "Rhino 7"; Exe = Join-Path $pf "Rhino 7\\System\\Rhino.exe"; Ver = "7" },
  @{ Label = "Rhino 7 (x86)"; Exe = Join-Path $pf86 "Rhino 7\\System\\Rhino.exe"; Ver = "7" }
)

foreach ($t in $targets) {
  if (Install-EchoForRhino -Label $t.Label -RhinoExe $t.Exe -ApiVersion $t.Ver) {
    $installed = $true
  }
}

Remove-Item -Recurse -Force $tempRoot -ErrorAction SilentlyContinue

Write-Host ""
if (-not $installed) {
  Write-Host "  No Rhino 7 or 8 found. Install Rhino, then run Echo Setup again." -ForegroundColor Yellow
  Write-Host "  Get Echo Setup from: $AppUrl/echo" -ForegroundColor Yellow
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
export function buildEchoSetupCmd(appUrl: string, accessToken: string): string {
  const encoded = toPowerShellEncodedCommand(buildFullInstallScript(appUrl, accessToken));
  return `@echo off
title Echo Setup - Esi
echo.
echo   Echo Setup - Esi
echo   This will authorize this PC and install Echo in Rhino 7 or 8.
echo   Rhino may open briefly to complete the install.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${encoded}
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/echo and download Echo Setup again.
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
