/** One-click Echo setup for Rhino 7/8 on Windows (authorize + install plugin). */

import { ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";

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

  return `# Echo Setup - Esi (auto-install for Rhino)
$ErrorActionPreference = "Stop"
$EchoSetupVersion = '${ECHO_SETUP_VERSION}'
try { Unblock-File -LiteralPath $MyInvocation.MyCommand.Path -ErrorAction SilentlyContinue } catch {}
$AppUrl = '${safeUrl}'
$Token = '${safeToken}'
${refreshLine}
$PreferredVersion = '${preferredVersion}'

Write-Host ""
Write-Host "  Echo Setup v$EchoSetupVersion - Esi" -ForegroundColor Cyan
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
if ($RefreshToken) { $config.refreshToken = $RefreshToken }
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
try {
  [Environment]::SetEnvironmentVariable("OOO_MVP1B", "1", "User")
  $env:OOO_MVP1B = "1"
  Write-Host "  [OK] Enabled timeline travel (Land + merge)" -ForegroundColor Green
} catch {}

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

function Get-EchoPluginRegistryPath([string]$Major) {
  $guid = "4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b"
  return "HKCU\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$guid"
}

function Get-EchoPluginFileName([string]$Major) {
  try {
    $plugKey = Get-EchoPluginRegistryPath $Major
    $fileOut = reg query "$plugKey\\PlugIn" /v FileName 2>$null
    if (-not $fileOut) { return $null }
    return ($fileOut | Select-String "FileName" | ForEach-Object { ($_ -split "REG_SZ", 2)[1].Trim() })
  } catch {
    return $null
  }
}

function Test-EchoPluginInstalled([string]$Major, [string]$ExpectedRhp) {
  try {
    $plugKey = Get-EchoPluginRegistryPath $Major
    $cmdOut = reg query "$plugKey\\CommandList" /v OooConnect 2>$null
    if (-not $cmdOut) { return $false }
    $file = Get-EchoPluginFileName $Major
    if (-not ($file -and (Test-Path -LiteralPath $file))) { return $false }
    if ($ExpectedRhp) {
      $expected = (Resolve-Path -LiteralPath $ExpectedRhp -ErrorAction SilentlyContinue).Path
      $actual = (Resolve-Path -LiteralPath $file -ErrorAction SilentlyContinue).Path
      if ($expected -and $actual -and ($expected -ine $actual)) { return $false }
    }
    return $true
  } catch {
    return $false
  }
}

function Write-EchoPluginDiagnostics([string]$Major, [string]$ExpectedRhp) {
  $file = Get-EchoPluginFileName $Major
  $plugKey = Get-EchoPluginRegistryPath $Major
  $hasConnect = [bool](reg query "$plugKey\\CommandList" /v OooConnect 2>$null)
  $hasVersion = [bool](reg query "$plugKey\\CommandList" /v OooVersion 2>$null)
  Write-Host "  Diagnostic: OooConnect=$hasConnect OooVersion=$hasVersion" -ForegroundColor DarkYellow
  if ($file) { Write-Host "  Diagnostic: registry FileName=$file" -ForegroundColor DarkYellow }
  if ($ExpectedRhp) { Write-Host "  Diagnostic: expected FileName=$ExpectedRhp" -ForegroundColor DarkYellow }
}

function Set-EchoRegistryPath {
  param([string]$Major, [string]$Rhp)
  $base = Get-EchoPluginRegistryPath $Major
  reg add "$base\\PlugIn" /v FileName /t REG_SZ /d "$Rhp" /f 2>$null | Out-Null
  reg add "$base\\PlugIn" /v Name /t REG_SZ /d "Ooo.Rhino" /f 2>$null | Out-Null
  reg add "$base\\PlugIn" /v LoadProtection /t REG_DWORD /d 0 /f 2>$null | Out-Null
  reg add "$base\\PlugIn" /v LoadMode /t REG_DWORD /d 2 /f 2>$null | Out-Null
  reg add $base /v LoadProtection /t REG_DWORD /d 0 /f 2>$null | Out-Null
  reg add $base /v LoadMode /t REG_DWORD /d 2 /f 2>$null | Out-Null
}

function Remove-EchoYakPackageDir {
  param([string]$Major)
  $pkgRoot = Join-Path $env:APPDATA ("McNeel\\Rhinoceros\\packages\\$Major.0\\echo")
  if (Test-Path -LiteralPath $pkgRoot) {
    Write-Host "  Removing Yak package folder: $pkgRoot" -ForegroundColor Yellow
    Remove-Item -LiteralPath $pkgRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}

function Uninstall-EchoYakPackage {
  param([string]$RhinoExe, [string]$Major)
  $yakExe = Join-Path (Split-Path $RhinoExe -Parent) "Yak.exe"
  if (Test-Path $yakExe) {
    Write-Host "  Removing old Yak Package Manager copy (if any)..." -ForegroundColor Yellow
    foreach ($pkg in @("echo", "Ooo.Rhino", "ooo.rhino")) {
      $null = @(& $yakExe uninstall $pkg 2>&1)
    }
  }
  Remove-EchoYakPackageDir -Major $Major
}

function Enable-EchoLoadProtection([string]$Major) {
  $base = Get-EchoPluginRegistryPath $Major
  reg add $base /v LoadProtection /t REG_DWORD /d 0 /f 2>$null | Out-Null
  reg add $base /v LoadMode /t REG_DWORD /d 2 /f 2>$null | Out-Null
  reg add "$base\\PlugIn" /v LoadProtection /t REG_DWORD /d 0 /f 2>$null | Out-Null
  reg add "$base\\PlugIn" /v LoadMode /t REG_DWORD /d 2 /f 2>$null | Out-Null
}

function Format-RhinoMacroPath([string]$Path) {
  $p = ($Path -replace '\\\\', '/')
  if ($p -match '\\s') { return '"' + $p + '"' }
  return $p
}

function Invoke-RhinoMacro {
  param(
    [string]$RhinoExe,
    [string]$WorkDir,
    [string]$Macro,
    [int]$TimeoutSec = 180
  )
  # /runscript must be one quoted token — otherwise Rhino treats each word as a file to open
  # (e.g. "File type not supported (_Plugins)" or "(_Load)").
  $runArg = "/runscript=\`"$Macro\`""
  $proc = Start-Process -FilePath $RhinoExe -WorkingDirectory $WorkDir -ArgumentList @("/nosplash", $runArg) -PassThru
  $finished = $proc.WaitForExit($TimeoutSec * 1000)
  if (-not $finished) {
    Get-Process -Name "Rhino" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    return $false
  }
  Start-Sleep -Seconds 2
  return $true
}

function Start-RhinoBrief([string]$RhinoExe) {
  [void](Invoke-RhinoMacro -RhinoExe $RhinoExe -WorkDir $env:TEMP -Macro "_-Exit")
}

function Install-EchoViaYak {
  param(
    [string]$InstallDir,
    [string]$RhinoExe,
    [string]$Major
  )
  $yakExe = Join-Path (Split-Path $RhinoExe -Parent) "Yak.exe"
  if (-not (Test-Path $yakExe)) { return $false }

  $manifestPath = Join-Path $InstallDir "manifest.yml"
  $manifest = @"
name: echo
version: $EchoSetupVersion
authors:
  - OOO
description: Echo for Rhino v$EchoSetupVersion - Esi cloud sync
"@
  Set-Content -Path $manifestPath -Value $manifest -Encoding UTF8

  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  Push-Location $InstallDir
  try {
    $buildOut = @(& $yakExe build 2>&1)
    $outText = ($buildOut | ForEach-Object { "$_" }) -join [Environment]::NewLine
    if ($outText -match "Content version doesn't match manifest: '([^']+)'") {
      $contentVer = $Matches[1]
      $manifest = @"
name: echo
version: $contentVer
authors:
  - OOO
description: Echo for Rhino - Esi cloud sync
"@
      Set-Content -Path $manifestPath -Value $manifest -Encoding UTF8
      $null = @(& $yakExe build 2>&1)
    }
    if ($LASTEXITCODE -ne 0) { return $false }
    $yakFile = Get-ChildItem -Filter "*.yak" | Select-Object -First 1
    if (-not $yakFile) { return $false }
    $null = @(& $yakExe install $yakFile.FullName 2>&1)
    if ($LASTEXITCODE -ne 0) { return $false }
  } catch {
    return $false
  } finally {
    $ErrorActionPreference = $prevEap
    Pop-Location
  }

  Start-RhinoBrief -RhinoExe $RhinoExe
  $rhp = Join-Path $InstallDir "Ooo.Rhino.rhp"
  return (Test-EchoPluginInstalled -Major $Major -ExpectedRhp $rhp)
}

function Install-EchoViaPlugInManager {
  param(
    [string]$InstallDir,
    [string]$RhinoExe,
    [string]$Major
  )
  $rhp = Join-Path $InstallDir "Ooo.Rhino.rhp"
  $rhpMacro = Format-RhinoMacroPath $rhp
  Set-EchoRegistryPath -Major $Major -Rhp $rhp
  Enable-EchoLoadProtection $Major
  $loadMacro = "_-PlugInManager _Install $rhpMacro _Enter _-Exit"
  [void](Invoke-RhinoMacro -RhinoExe $RhinoExe -WorkDir $InstallDir -Macro $loadMacro -TimeoutSec 240)
  return (Test-EchoPluginInstalled -Major $Major -ExpectedRhp $rhp)
}

function Install-EchoViaPlugInsLoad {
  param(
    [string]$InstallDir,
    [string]$RhinoExe,
    [string]$Major
  )
  $rhp = Join-Path $InstallDir "Ooo.Rhino.rhp"
  $rhpMacro = Format-RhinoMacroPath $rhp
  Set-EchoRegistryPath -Major $Major -Rhp $rhp
  Enable-EchoLoadProtection $Major
  $loadMacro = "_-PlugIns _Load $rhpMacro _Enter _-Exit"
  [void](Invoke-RhinoMacro -RhinoExe $RhinoExe -WorkDir $InstallDir -Macro $loadMacro -TimeoutSec 240)
  if (Test-EchoPluginInstalled -Major $Major -ExpectedRhp $rhp) { return $true }
  $loadMacro2 = "_-PlugIns _Load ($rhpMacro) _Enter _-Exit"
  [void](Invoke-RhinoMacro -RhinoExe $RhinoExe -WorkDir $InstallDir -Macro $loadMacro2 -TimeoutSec 240)
  return (Test-EchoPluginInstalled -Major $Major -ExpectedRhp $rhp)
}

function Install-EchoViaRegistryStartup {
  param(
    [string]$InstallDir,
    [string]$RhinoExe,
    [string]$Major
  )
  $rhp = Join-Path $InstallDir "Ooo.Rhino.rhp"
  if (-not (Test-Path -LiteralPath $rhp)) { return $false }
  Set-EchoRegistryPath -Major $Major -Rhp $rhp
  Enable-EchoLoadProtection $Major
  Start-RhinoBrief -RhinoExe $RhinoExe
  return (Test-EchoPluginInstalled -Major $Major -ExpectedRhp $rhp)
}

function Install-EchoViaRegistry {
  param(
    [string]$InstallDir,
    [string]$RhinoExe,
    [string]$Major
  )
  return Install-EchoViaRegistryStartup -InstallDir $InstallDir -RhinoExe $RhinoExe -Major $Major
}

function Install-EchoForRhino {
  param(
    [string]$Label,
    [string]$RhinoExe,
    [string]$ApiVersion,
    [string]$Major
  )
  if (-not (Test-Path $RhinoExe)) { return $false }

  $expectedRhp = Join-Path $installDir "Ooo.Rhino.rhp"
  Uninstall-EchoYakPackage -RhinoExe $RhinoExe -Major $Major
  $wasInstalled = Test-EchoPluginInstalled -Major $Major -ExpectedRhp $expectedRhp
  if ($wasInstalled) {
    Write-Host "  Echo v$EchoSetupVersion already on ProgramData path - refreshing bundle..." -ForegroundColor Yellow
  } elseif (Test-EchoPluginInstalled -Major $Major) {
    Write-Host "  Replacing old Echo copy (Yak or other path) with v$EchoSetupVersion..." -ForegroundColor Yellow
  }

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

  Write-Host "  Registering Echo with Rhino..." -ForegroundColor Cyan

  $ok = $false
  Write-Host "  Installing via Yak package..." -ForegroundColor Cyan
  if (Install-EchoViaYak -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major) {
    $ok = $true
  }

  if (-not $ok) {
    Write-Host "  Installing via Plug-in Manager..." -ForegroundColor Cyan
    if (Install-EchoViaPlugInManager -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major) {
      $ok = $true
    }
  }

  if (-not $ok) {
    Write-Host "  Installing via Plug-ins Load..." -ForegroundColor Cyan
    if (Install-EchoViaPlugInsLoad -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major) {
      $ok = $true
    }
  }

  if (-not $ok) {
    Write-Host "  Retrying via registry startup load..." -ForegroundColor Yellow
    if (Install-EchoViaRegistry -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major) {
      $ok = $true
    }
  }

  if (-not $ok -and (Test-EchoPluginInstalled -Major $Major)) {
    Write-Host "  Echo registered on a different path - repointing registry to ProgramData..." -ForegroundColor Yellow
    Set-EchoRegistryPath -Major $Major -Rhp $rhp
    Remove-EchoYakPackageDir -Major $Major
    if (Install-EchoViaPlugInManager -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major) { $ok = $true }
    elseif (Install-EchoViaRegistryStartup -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major) { $ok = $true }
  }

  if ($ok) {
    Set-Content -Path (Join-Path $installDir "echo-plugin-version.txt") -Value $EchoSetupVersion -Encoding UTF8 -Force
    if ($wasInstalled) {
      Write-Host "  [OK] Echo v$EchoSetupVersion refreshed for $Label (run OooVersion in Rhino to confirm)" -ForegroundColor Green
    } else {
      Write-Host "  [OK] Echo v$EchoSetupVersion installed for $Label (run OooVersion in Rhino to confirm)" -ForegroundColor Green
    }
    return $true
  }

  Write-Host "  Auto-install could not register Echo in $Label" -ForegroundColor Red
  Write-EchoPluginDiagnostics -Major $Major -ExpectedRhp $rhp
  Write-Host "  Manual: quit Rhino, uninstall Ooo.Rhino in Package Manager, then drag:" -ForegroundColor Yellow
  Write-Host "  $rhp" -ForegroundColor Yellow
  Write-Host "  (Do not double-click the .rhp file - that causes File Open Error)" -ForegroundColor Yellow
  try { Start-Process "explorer.exe" -ArgumentList $installDir } catch {}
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
  Write-Host "  Manual fallback: open Rhino and drag Ooo.Rhino.rhp from:" -ForegroundColor Yellow
  Write-Host "  $installDir" -ForegroundColor Yellow
  Write-Host "  Or sign in again at $AppUrl/echo and re-download Echo Setup." -ForegroundColor Yellow
  exit 1
}

Write-Host "  Done! Open Rhino - you should see: OOO for Rhino v$EchoSetupVersion loaded" -ForegroundColor Green
Write-Host "  Then run OooVersion, open a saved .3dm, and run OooConnect" -ForegroundColor Green
Write-Host ""
`;

}

/** Self-extracting .cmd — double-click; embeds full script (no command-line length limit). */
export function buildEchoSetupCmd(
  appUrl: string,
  accessToken: string,
  preferredVersion: "7" | "8" = "8",
  refreshToken?: string | null,
): string {
  const ps1 = buildFullInstallScript(appUrl, accessToken, preferredVersion, refreshToken);
  const payload = Buffer.from(ps1, "utf8").toString("base64");

  return `@echo off
setlocal
cd /d "%~dp0"
title Echo Setup v${ECHO_SETUP_VERSION} - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Echo Setup v${ECHO_SETUP_VERSION} - Esi
echo   Installing Echo for Rhino - please wait...
echo   Rhino will open briefly, install the plugin, then close.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt EchoSetup.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('EchoSetup-' + [guid]::NewGuid().ToString('n') + '.ps1'); [IO.File]::WriteAllText($p, [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload))); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/echo and download Echo Setup again.
  echo   Or open Rhino, open Explorer to %%ProgramData%%\\Esi\\Echo, drag Ooo.Rhino.rhp in.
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
