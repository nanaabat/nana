/**
 * Shared PowerShell for installing Ooo.Rhino into McNeel Plug-ins (registry-first).
 * Used by Echo Setup (`/api/rhino/setup`) and Dood (`/api/ooo/setup`).
 *
 * Caller must set before invoking install functions:
 *   $AppUrl, $script:AuthHeaders, $EchoSetupVersion
 *   $RhinoPluginMarkerVersion (UTF-16 stamp inside Ooo.Rhino.rhp; may lag Setup version)
 */

/** Hub path after sign-in for re-download copy (no leading slash required in messages). */
export function buildRhinoInstallPsFragment(hubPath = "/dood"): string {
  const hub = hubPath.startsWith("/") ? hubPath : `/${hubPath}`;
  return `
$EchoPluginGuid = "4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b"
if (-not $RhinoPluginMarkerVersion) { $RhinoPluginMarkerVersion = $EchoSetupVersion }

function Get-EchoRhinoInstallDir([string]$Major) {
  $folder = "Ooo Echo ($EchoPluginGuid)"
  return Join-Path $env:ProgramData "McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$folder"
}
function Remove-ExtraRhinoBundleFiles([string]$Dir) {
  Get-ChildItem $Dir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notin @("Ooo.Rhino.rhp", "Ooo.Client.dll") } |
    Remove-Item -Force -ErrorAction SilentlyContinue
}

function Stop-EchoRhinoProcesses {
  $procs = @(Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match '^(Rhino|Rhinoceros)'
  })
  if ($procs.Count -eq 0) { return }
  Write-Host "  Closing Rhino so Dood can replace the plugin..." -ForegroundColor Yellow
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
  $marker = $RhinoPluginMarkerVersion
  if (Test-EchoRhpContainsVersion $RhpPath $marker) {
    Write-Host "  [OK] On-disk Ooo.Rhino.rhp contains v$marker ($len bytes)" -ForegroundColor Green
    return $true
  }
  if ($Expected -ne $marker -and (Test-EchoRhpContainsVersion $RhpPath $Expected)) {
    Write-Host "  [OK] On-disk Ooo.Rhino.rhp contains v$Expected ($len bytes)" -ForegroundColor Green
    return $true
  }
  Write-Host "  Installed plugin version mismatch." -ForegroundColor Red
  Write-Host "  Expected UTF-16 marker v$marker inside Ooo.Rhino.rhp ($len bytes)." -ForegroundColor Red
  Write-Host "  Close every Rhino window, delete the Plug-ins\\Ooo Echo folder if needed, then re-run Dood from $AppUrl${hub}." -ForegroundColor Yellow
  return $false
}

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
    $norm = $file.Replace('/', '\\').ToLowerInvariant()
    return $norm.Contains("\\mcneel\\rhinoceros\\") -and $norm.Contains("ooo echo") -and $norm.EndsWith("\\ooo.rhino.rhp")
  } catch {
    return $false
  }
}

function Enable-EchoLoadProtection([string]$Major) {
  $base = "HKCU\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$EchoPluginGuid"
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
    Write-Host "  Dood already registered - refreshing from latest bundle..." -ForegroundColor Yellow
  }

  Write-Host "  Installing Dood for $Label..." -ForegroundColor Cyan
  Stop-EchoRhinoProcesses
  $existingRhp = Join-Path $installDir "Ooo.Rhino.rhp"
  if (-not (Wait-EchoFileWritable $existingRhp 25)) {
    Write-Host "  Cannot replace locked Ooo.Rhino.rhp. Close Rhino completely and retry." -ForegroundColor Red
    return $false
  }

  if (-not (Ensure-EchoHostSession)) { return $false }

  $zipPath = Join-Path $env:TEMP ("dood-rhino-" + [guid]::NewGuid().ToString("n") + ".zip")
  $stageDir = Join-Path $env:TEMP ("dood-stage-" + [guid]::NewGuid().ToString("n"))
  $downloadUrl = "$AppUrl/api/rhino/download?version=$ApiVersion&format=zip&_v=$EchoSetupVersion"

  try {
    Write-Host "  Downloading plugin bundle (expects marker v$RhinoPluginMarkerVersion)..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Force -Path $stageDir | Out-Null
    Invoke-WebRequest -Uri $downloadUrl -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 60
    Expand-Archive -Path $zipPath -DestinationPath $stageDir -Force
  } catch {
    $msg = "$($_.Exception.Message)"
    Write-Host "  Failed to download plugin bundle for $Label" -ForegroundColor Red
    Write-Host "  $msg" -ForegroundColor Red
    if ($msg -match "401|Unauthorized") {
      Write-Host "  Hint: session expired mid-setup. Re-download Dood from $AppUrl${hub} (do not re-run an old .cmd)." -ForegroundColor Yellow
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
  if (-not (Assert-EchoRhpVersion $stageRhp $EchoSetupVersion)) {
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  }

  Stop-EchoRhinoProcesses
  if (-not (Wait-EchoFileWritable $existingRhp 25)) {
    Write-Host "  Ooo.Rhino.rhp still locked after closing Rhino." -ForegroundColor Red
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  }

  $backupDir = Join-Path $env:TEMP ("dood-backup-" + [guid]::NewGuid().ToString("n"))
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

  Write-Host "  Registering Dood (registry - fast path)..." -ForegroundColor Cyan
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
    Disable-StaleYakEchoPackage
    if (-not (Test-EchoPluginInstalled $Major)) {
      Write-Host "  Re-applying ProgramData registry after Yak quarantine..." -ForegroundColor Yellow
      $ok = Install-EchoViaRegistry -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major
    }
    if ($wasInstalled) {
      Write-Host "  [OK] Dood refreshed for $Label (OooConnect available)" -ForegroundColor Green
    } else {
      Write-Host "  [OK] Dood newly installed for $Label (OooConnect available)" -ForegroundColor Green
    }
    return $ok
  }

  Write-Host "  Auto-install could not register Dood in $Label" -ForegroundColor Red
  Write-Host "  Manual (30 seconds): open Rhino, then drag this file into the Rhino window:" -ForegroundColor Yellow
  Write-Host "  $rhp" -ForegroundColor Yellow
  Write-Host "  (Do not double-click the .rhp file - that causes File Open Error)" -ForegroundColor Yellow
  try { Start-Process "explorer.exe" -ArgumentList $installDir } catch {}
  return $false
}

function Install-OooRhinoIfDetected {
  param([string]$PreferredVersion = "8")
  Disable-StaleYakEchoPackage
  $pf = $env:ProgramFiles
  $pf86 = \${env:ProgramFiles(x86)}
  $targets = @(
    @{ Label = "Rhino 8"; Exe = Join-Path $pf "Rhino 8\\System\\Rhino.exe"; Ver = "8"; Major = "8" },
    @{ Label = "Rhino 8 (x86)"; Exe = Join-Path $pf86 "Rhino 8\\System\\Rhino.exe"; Ver = "8"; Major = "8" },
    @{ Label = "Rhino 7"; Exe = Join-Path $pf "Rhino 7\\System\\Rhino.exe"; Ver = "7"; Major = "7" },
    @{ Label = "Rhino 7 (x86)"; Exe = Join-Path $pf86 "Rhino 7\\System\\Rhino.exe"; Ver = "7"; Major = "7" }
  )
  $anyRhino = @($targets | Where-Object { Test-Path $_.Exe }).Count -gt 0
  if (-not $anyRhino) {
    Write-Host "  [Rhino] not detected - skip" -ForegroundColor DarkGray
    return $false
  }
  $first = @($targets | Where-Object { $_.Ver -eq $PreferredVersion -and (Test-Path $_.Exe) })
  $rest = @($targets | Where-Object { $_.Ver -ne $PreferredVersion -and (Test-Path $_.Exe) })
  foreach ($row in ($first + $rest)) {
    if (Install-EchoForRhino -Label $row.Label -RhinoExe $row.Exe -ApiVersion $row.Ver -Major $row.Major) {
      return $true
    }
  }
  return $false
}
`;
}
