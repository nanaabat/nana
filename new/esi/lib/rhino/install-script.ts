/** One-click Echo setup for Rhino 7/8 on Windows (authorize + install plugin). */

import { buildEchoProfilePersistPsFragment } from "@/lib/echo/echo-host-profiles";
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
$script:AuthHeaders = @{ Authorization = "Bearer $Token" }

Write-Host ""
Write-Host "  Echo Setup v$EchoSetupVersion - Esi" -ForegroundColor Cyan
Write-Host "  Installing Echo for Rhino..." -ForegroundColor Cyan
Write-Host ""

# --- 0. Ensure Bearer is still valid (Setup .cmd may sit idle past JWT TTL) ---
function Update-EchoAuthHeaders {
  $script:AuthHeaders = @{ Authorization = "Bearer $Token" }
}

function Ensure-EchoAccessToken {
  Update-EchoAuthHeaders
  try {
    $null = Invoke-RestMethod -Uri "$AppUrl/api/ooo/session" -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
    return $true
  } catch {
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch {}
    if ($status -ne 401 -and $status -ne 403) {
      Write-Host "  Note: session check failed ($_) - will retry download with current token" -ForegroundColor Yellow
      return $true
    }
  }

  if (-not $RefreshToken) {
    Write-Host "  Session expired. Sign in again at $AppUrl/echo and re-download Echo Setup." -ForegroundColor Red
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
    Update-EchoAuthHeaders
    Write-Host "  [OK] Session refreshed" -ForegroundColor Green
    try {
      $cfgPath = Join-Path (Join-Path $env:USERPROFILE ".esi") "config.json"
      if (Test-Path $cfgPath) {
        $cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
        $cfg.accessToken = $Token
        if ($RefreshToken) { $cfg.refreshToken = $RefreshToken }
        $cfg | ConvertTo-Json | Set-Content -Path $cfgPath -Encoding UTF8
      }
    } catch {}
    return $true
  } catch {
    Write-Host "  Could not refresh session: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "  Sign in again at $AppUrl/echo and re-download Echo Setup." -ForegroundColor Yellow
    return $false
  }
}

if (-not (Ensure-EchoAccessToken)) { exit 1 }

# --- 1. Authorize this PC + fetch Esi cloud endpoint ---
$esiDir = Join-Path $env:USERPROFILE ".esi"
$EchoPluginGuid = "4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b"
function Get-EchoRhinoInstallDir([string]$Major) {
  $folder = "Ooo Echo ($EchoPluginGuid)"
  return Join-Path $env:ProgramData "McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$folder"
}
function Remove-ExtraRhinoBundleFiles([string]$Dir) {
  Get-ChildItem $Dir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notin @("Ooo.Rhino.rhp", "Ooo.Client.dll") } |
    Remove-Item -Force -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Force -Path $esiDir | Out-Null
${buildEchoProfilePersistPsFragment()}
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
  Write-Host "  [WARN] No refreshToken in this download - after ~1h idle you may need Echo Setup again." -ForegroundColor Yellow
  Write-Host "         Sign in at $AppUrl/echo and re-download while the browser session is active." -ForegroundColor Yellow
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

# --- 2. Close Rhino if running (plugin DLLs lock on Windows) ---
function Stop-EchoRhinoProcesses {
  $procs = @(Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match '^(Rhino|Rhinoceros)'
  })
  if ($procs.Count -eq 0) { return }
  Write-Host "  Closing Rhino so Echo can replace the plugin..." -ForegroundColor Yellow
  $procs | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
}

function Wait-EchoFileWritable([string]$Path, [int]$TimeoutSec = 20) {
  if (-not (Test-Path -LiteralPath $Path)) { return $true }
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    try {
      $fs = [IO.File]::Open($Path, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
      $fs.Close()
      return $true
    } catch {
      Start-Sleep -Milliseconds 500
    }
  }
  return $false
}

function Test-EchoRhpContainsVersion([string]$RhpPath, [string]$Expected) {
  if (-not (Test-Path -LiteralPath $RhpPath)) { return $false }
  if ([string]::IsNullOrWhiteSpace($Expected)) { return $false }
  try {
    $bytes = [IO.File]::ReadAllBytes($RhpPath)
    $needle = [Text.Encoding]::Unicode.GetBytes($Expected)
    if ($needle.Length -eq 0 -or $bytes.Length -lt $needle.Length) { return $false }
    $limit = $bytes.Length - $needle.Length
    for ($i = 0; $i -le $limit; $i++) {
      $ok = $true
      for ($j = 0; $j -lt $needle.Length; $j++) {
        if ($bytes[$i + $j] -ne $needle[$j]) { $ok = $false; break }
      }
      if ($ok) { return $true }
    }
  } catch {}
  return $false
}

function Assert-EchoRhpVersion([string]$RhpPath, [string]$Expected) {
  $len = 0
  try { $len = (Get-Item -LiteralPath $RhpPath).Length } catch {}
  if (-not (Test-EchoRhpContainsVersion $RhpPath $Expected)) {
    Write-Host "  Installed plugin version mismatch." -ForegroundColor Red
    Write-Host "  Expected UTF-16 marker v$Expected inside Ooo.Rhino.rhp ($len bytes)." -ForegroundColor Red
    Write-Host "  Your existing installation was not intentionally removed. Close Rhino and run this setup again." -ForegroundColor Yellow
    return $false
  }
  Write-Host "  [OK] On-disk Ooo.Rhino.rhp contains v$Expected ($len bytes)" -ForegroundColor Green
  return $true
}

Stop-EchoRhinoProcesses

# Yak Package Manager "echo" (and echo.retired-*) still loads if left under packages\\N.0.
# Rename alone is not enough: Rhino rewrites PlugIn\\FileName back to the Yak .rhp on boot.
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
          Write-Host "  [OK] Quarantined Yak $($_.Name) (Rhino $Major) so ProgramData install loads" -ForegroundColor Green
        } catch {
          Write-Host "  [WARN] Could not quarantine Yak $($_.Name) (Rhino $Major): $($_.Exception.Message)" -ForegroundColor Yellow
        }
      }
  }
}
Disable-StaleYakEchoPackage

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
    $guid = $EchoPluginGuid
    $plugKey = "HKCU\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$guid"
    $fileOut = reg query "$plugKey\\PlugIn" /v FileName 2>$null
    if (-not $fileOut) { return $false }
    $file = ($fileOut | Select-String "FileName" | ForEach-Object { ($_ -split "REG_SZ", 2)[1].Trim() })
    if (-not ($file -and (Test-Path -LiteralPath $file))) { return $false }
    # Rhino 8 loads .NET plugins from McNeel Plug-ins folder, not Esi\\Echo.
    $norm = $file.Replace('/', '\\').ToLowerInvariant()
    return $norm.Contains("\\mcneel\\rhinoceros\\") -and $norm.Contains("ooo echo") -and $norm.EndsWith("\\ooo.rhino.rhp")
  } catch {
    return $false
  }
}

function Enable-EchoLoadProtection([string]$Major) {
  $base = "HKCU\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$EchoPluginGuid"
  # PlugInLoadTime: Disabled=0, AtStartup=1, WhenNeeded=2. Use 1 so OOO loads at boot.
  # WhenNeeded (2) hides commands until first load, so mistyped OooVersion looks like install failed.
  reg add $base /v LoadMode /t REG_DWORD /d 1 /f 2>$null | Out-Null
}

function Invoke-RhinoMacro {
  param(
    [string]$RhinoExe,
    [string]$WorkDir,
    [string]$Macro,
    [int]$TimeoutSec = 90
  )
  $runArg = '/runscript="' + $Macro + '"'
  $proc = Start-Process -FilePath $RhinoExe -WorkingDirectory $WorkDir -ArgumentList @("/nosplash", "/safemode", $runArg) -PassThru
  $finished = $proc.WaitForExit($TimeoutSec * 1000)
  if (-not $finished) {
    Write-Host "  Rhino did not exit in \${TimeoutSec}s - stopping..." -ForegroundColor Yellow
    Get-Process -Name "Rhino" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    return $false
  }
  Start-Sleep -Seconds 1
  return $true
}

function Install-EchoViaRegistry {
  param(
    [string]$InstallDir,
    [string]$RhinoExe,
    [string]$Major,
    [switch]$StartRhino
  )
  $guid = $EchoPluginGuid
  $rhp = Join-Path $InstallDir "Ooo.Rhino.rhp"
  if (-not (Test-Path -LiteralPath $rhp)) { return $false }
  $base = "HKCU\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$guid"
  reg add "$base\\PlugIn" /v FileName /t REG_SZ /d "$rhp" /f 2>$null | Out-Null
  reg add "$base\\PlugIn" /v Name /t REG_SZ /d "Ooo.Rhino" /f 2>$null | Out-Null
  reg add "$base\\PlugIn" /v LoadMode /t REG_DWORD /d 1 /f 2>$null | Out-Null
  reg add $base /v LoadMode /t REG_DWORD /d 1 /f 2>$null | Out-Null
  reg add $base /v DirectoryInstall /t REG_DWORD /d 0 /f 2>$null | Out-Null
  reg add $base /v Name /t REG_SZ /d "Ooo Echo" /f 2>$null | Out-Null
  reg add $base /v EnglishName /t REG_SZ /d "Ooo.Rhino" /f 2>$null | Out-Null
  reg add $base /v Type /t REG_DWORD /d 2 /f 2>$null | Out-Null
  reg add $base /v Organization /t REG_SZ /d "OOO" /f 2>$null | Out-Null
  reg add $base /v IsDotNETPlugIn /t REG_DWORD /d 1 /f 2>$null | Out-Null
  reg add $base /v RegPath /t REG_SZ /d "\\\\HKEY_CURRENT_USER\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-Ins\\$guid" /f 2>$null | Out-Null
  # Do NOT pre-write CommandList. Partial command registration makes Rhino try nested
  # LoadPlugIn during startup ("LoadPlugIn cannot be called while a plug-in is being loaded").
  # Rhino fills CommandList after the first successful load.
  # Use cmd.exe so a missing key never raises under $ErrorActionPreference=Stop.
  cmd.exe /c ('reg delete "' + $base + '\\CommandList" /f >nul 2>&1') | Out-Null
  Enable-EchoLoadProtection $Major
  if ($StartRhino) {
    [void](Invoke-RhinoMacro -RhinoExe $RhinoExe -WorkDir $env:TEMP -Macro "_-Exit" -TimeoutSec 60)
  }
  $ok = Test-EchoPluginInstalled $Major
  if ($ok) {
    Write-Host "  Registry FileName -> $rhp (McNeel Plug-ins, no CommandList prewrite)" -ForegroundColor DarkGray
  }
  return $ok
}

function Install-EchoViaPlugInsLoad {
  param(
    [string]$InstallDir,
    [string]$RhinoExe,
    [string]$Major
  )
  $rhp = Join-Path $InstallDir "Ooo.Rhino.rhp"
  $rhpMacro = ($rhp -replace '\\\\', '/')
  Enable-EchoLoadProtection $Major
  $loadMacro = "_-Options _PlugIns _Load ($rhpMacro) _Enter _-Exit"
  [void](Invoke-RhinoMacro -RhinoExe $RhinoExe -WorkDir $InstallDir -Macro $loadMacro -TimeoutSec 90)
  return (Test-EchoPluginInstalled $Major)
}

function Install-EchoForRhino {
  param(
    [string]$Label,
    [string]$RhinoExe,
    [string]$ApiVersion,
    [string]$Major
  )
  if (-not (Test-Path $RhinoExe)) { return $false }

  $installDir = Get-EchoRhinoInstallDir $Major
  $wasInstalled = Test-EchoPluginInstalled $Major
  if ($wasInstalled) {
    Write-Host "  Echo already registered - refreshing from latest bundle..." -ForegroundColor Yellow
  }

  Write-Host "  Installing Echo for $Label..." -ForegroundColor Cyan
  Stop-EchoRhinoProcesses
  $existingRhp = Join-Path $installDir "Ooo.Rhino.rhp"
  if (-not (Wait-EchoFileWritable $existingRhp 25)) {
    Write-Host "  Cannot replace locked Ooo.Rhino.rhp. Close Rhino completely and retry." -ForegroundColor Red
    return $false
  }

  if (-not (Ensure-EchoAccessToken)) { return $false }

  $zipPath = Join-Path $env:TEMP ("echo-rhino-" + [guid]::NewGuid().ToString("n") + ".zip")
  $stageDir = Join-Path $env:TEMP ("echo-stage-" + [guid]::NewGuid().ToString("n"))
  $downloadUrl = "$AppUrl/api/rhino/download?version=$ApiVersion&format=zip&_v=$EchoSetupVersion"

  $maxBundleAttempts = 8
  $bundleReady = $false
  for ($attempt = 1; $attempt -le $maxBundleAttempts; $attempt++) {
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
    New-Item -ItemType Directory -Force -Path $stageDir | Out-Null

    try {
      Write-Host "  Downloading plugin bundle (expects v$EchoSetupVersion, attempt $attempt/$maxBundleAttempts)..." -ForegroundColor Cyan
      Invoke-WebRequest -Uri $downloadUrl -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
      Expand-Archive -Path $zipPath -DestinationPath $stageDir -Force
    } catch {
      $msg = "$($_.Exception.Message)"
      $status = $null
      try { $status = [int]$_.Exception.Response.StatusCode } catch {}
      if ($status -eq 503) {
        if ($attempt -lt $maxBundleAttempts) {
          Write-Host "  Echo v$EchoSetupVersion is still publishing. Retrying in 15 seconds..." -ForegroundColor Yellow
          Start-Sleep -Seconds 15
          continue
        }
        Write-Host "  Echo v$EchoSetupVersion is still publishing. Your existing installation is unchanged." -ForegroundColor Red
        Write-Host "  Wait one minute, then run this same setup file again." -ForegroundColor Yellow
        Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
        return $false
      }
      Write-Host "  Failed to download plugin bundle for $Label" -ForegroundColor Red
      Write-Host "  $msg" -ForegroundColor Red
      if ($msg -match "401|Unauthorized") {
        Write-Host "  Hint: session expired mid-setup. Re-download Echo Setup from $AppUrl/echo (do not re-run an old .cmd)." -ForegroundColor Yellow
      }
      Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
      return $false
    } finally {
      Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
    }

    if (-not (Test-ValidPluginBundle $stageDir)) {
      Write-Host "  Invalid plugin bundle (need Ooo.Rhino.rhp + Ooo.Client.dll together)" -ForegroundColor Red
      Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
      return $false
    }

    Remove-ExtraRhinoBundleFiles $stageDir
    $stageRhp = Join-Path $stageDir "Ooo.Rhino.rhp"
    if (Test-EchoRhpContainsVersion $stageRhp $EchoSetupVersion) {
      [void](Assert-EchoRhpVersion $stageRhp $EchoSetupVersion)
      $bundleReady = $true
      break
    }

    if ($attempt -lt $maxBundleAttempts) {
      Write-Host "  Echo v$EchoSetupVersion is still publishing. Retrying in 15 seconds..." -ForegroundColor Yellow
      Start-Sleep -Seconds 15
    }
  }

  if (-not $bundleReady) {
    Write-Host "  Echo v$EchoSetupVersion is still publishing. Your existing installation is unchanged." -ForegroundColor Red
    Write-Host "  Wait one minute, then run this same setup file again." -ForegroundColor Yellow
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  }

  $stageRhp = Join-Path $stageDir "Ooo.Rhino.rhp"

  Stop-EchoRhinoProcesses
  if (-not (Wait-EchoFileWritable $existingRhp 25)) {
    Write-Host "  Ooo.Rhino.rhp still locked after closing Rhino." -ForegroundColor Red
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  }

  # Replace install dir from staged files so a locked expand cannot leave a stale .rhp.
  $backupDir = Join-Path $env:TEMP ("echo-backup-" + [guid]::NewGuid().ToString("n"))
  try {
    if (Test-Path -LiteralPath $installDir) {
      Move-Item -LiteralPath $installDir -Destination $backupDir -Force
    }
    New-Item -ItemType Directory -Force -Path $installDir | Out-Null
    Copy-Item -Path (Join-Path $stageDir "*") -Destination $installDir -Recurse -Force
  } catch {
    Write-Host "  Failed to replace ProgramData plugin folder: $($_.Exception.Message)" -ForegroundColor Red
    if ((-not (Test-Path -LiteralPath $installDir)) -and (Test-Path -LiteralPath $backupDir)) {
      Move-Item -LiteralPath $backupDir -Destination $installDir -Force -ErrorAction SilentlyContinue
    }
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  } finally {
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $backupDir -Recurse -Force -ErrorAction SilentlyContinue
  }

  Get-ChildItem $installDir -File | Where-Object { $_.Extension -in ".rhp", ".dll" } | ForEach-Object {
    try { Unblock-File -LiteralPath $_.FullName -ErrorAction SilentlyContinue } catch {}
  }

  $rhp = Join-Path $installDir "Ooo.Rhino.rhp"
  if (-not (Assert-EchoRhpVersion $rhp $EchoSetupVersion)) { return $false }

  # Prefer registry (no Rhino launch). Avoid Yak + long PlugIns-Load boots that crash/stall Rhino.
  Write-Host "  Registering Echo (registry - fast path)..." -ForegroundColor Cyan
  $ok = Install-EchoViaRegistry -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major

  if (-not $ok) {
    Write-Host "  Retrying via Plug-ins Load (one short Rhino pass)..." -ForegroundColor Yellow
    if (Install-EchoViaPlugInsLoad -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major) {
      $ok = $true
    }
  }

  if (-not $ok) {
    Write-Host "  Retrying registry + brief Rhino start..." -ForegroundColor Yellow
    if (Install-EchoViaRegistry -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major -StartRhino) {
      $ok = $true
    }
  }

  if ($ok) {
    # Rhino Package Manager can resurrect Yak paths on boot; quarantine again after register.
    Disable-StaleYakEchoPackage
    if (-not (Test-EchoPluginInstalled $Major)) {
      Write-Host "  Re-applying ProgramData registry after Yak quarantine..." -ForegroundColor Yellow
      $ok = Install-EchoViaRegistry -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major
    }
    if ($wasInstalled) {
      Write-Host "  [OK] Echo refreshed for $Label (OooConnect available)" -ForegroundColor Green
    } else {
      Write-Host "  [OK] Echo newly installed for $Label (OooConnect available)" -ForegroundColor Green
    }
    return $ok
  }

  Write-Host "  Auto-install could not register Echo in $Label" -ForegroundColor Red
  Write-Host "  Manual (30 seconds): open Rhino, then drag this file into the Rhino window:" -ForegroundColor Yellow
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

$first = @($targets | Where-Object { $_.Ver -eq $PreferredVersion -and (Test-Path $_.Exe) })
$rest = @($targets | Where-Object { $_.Ver -ne $PreferredVersion -and (Test-Path $_.Exe) })

$installed = $false
foreach ($row in ($first + $rest)) {
  if ($installed) { break }
  if (Install-EchoForRhino -Label $row.Label -RhinoExe $row.Exe -ApiVersion $row.Ver -Major $row.Major) {
    $installed = $true
  }
}

Write-Host ""
if (-not $installed) {
  $fallbackDir = Get-EchoRhinoInstallDir $PreferredVersion
  Write-Host "  Echo could not be installed automatically." -ForegroundColor Yellow
  Write-Host "  Manual fallback: open Rhino and drag Ooo.Rhino.rhp from:" -ForegroundColor Yellow
  Write-Host "  $fallbackDir" -ForegroundColor Yellow
  Write-Host "  Or sign in again at $AppUrl/echo and re-download Echo Setup." -ForegroundColor Yellow
  exit 1
}

Write-Host "  Done! Open Rhino and run: OooVersion" -ForegroundColor Green
Write-Host "  Expect Plugin: v$EchoSetupVersion (then OooConnect on a saved .3dm)." -ForegroundColor Green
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
title Echo Setup v${ECHO_SETUP_VERSION} - Esi
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "try { Unblock-File -LiteralPath '%~f0' -ErrorAction SilentlyContinue } catch {}" >nul 2>&1
echo.
echo   Echo Setup v${ECHO_SETUP_VERSION} - Esi
echo   Installing Echo for Rhino - please wait...
echo   Fast path: download + registry (Rhino opens only if needed).
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { $lines = Get-Content -LiteralPath '%~f0' -Encoding UTF8; $payload = $lines[-1].Trim(); if ($payload.Length -lt 80) { Write-Host 'Corrupt EchoSetup.cmd - re-download from Esi.' -ForegroundColor Red; exit 1 }; $p = Join-Path $env:TEMP ('EchoSetup-' + [guid]::NewGuid().ToString('n') + '.ps1'); $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)); $utf8Bom = New-Object System.Text.UTF8Encoding $true; [IO.File]::WriteAllText($p, $text, $utf8Bom); try { Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue } catch {}; & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $p; $code = $LASTEXITCODE; Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue; exit $code }"
if errorlevel 1 (
  echo.
  echo   Setup failed. Sign in at ${appUrl}/echo and download Echo Setup again.
  echo   Or open Rhino, open Explorer to %%ProgramData%%\\McNeel\\Rhinoceros\\8.0\\Plug-ins\\Ooo Echo ^(4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b^), drag Ooo.Rhino.rhp in.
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
