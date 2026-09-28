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
  $folder = "Dood ($EchoPluginGuid)"
  return Join-Path $env:ProgramData "McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$folder"
}
function Get-EchoRhinoLegacyInstallDir([string]$Major) {
  $folder = "Ooo Echo ($EchoPluginGuid)"
  return Join-Path $env:ProgramData "McNeel\\Rhinoceros\\$Major.0\\Plug-ins\\$folder"
}
function Remove-ExtraRhinoBundleFiles([string]$Dir) {
  Get-ChildItem $Dir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notin @("Ooo.Rhino.rhp", "Ooo.Client.dll", "System.Speech.dll") } |
    Remove-Item -Force -ErrorAction SilentlyContinue
}

function Stop-EchoRhinoProcesses {
  $procs = @(Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match '^(Rhino|Rhinoceros)'
  })
  if ($procs.Count -eq 0) { return }
  Write-Host "  Closing Rhino so Doud can replace the plugin..." -ForegroundColor Yellow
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

function Find-EchoUtf16Ascii([byte[]]$Haystack, [string]$Ascii, [int]$StartByte = 0) {
  if ($null -eq $Haystack -or [string]::IsNullOrEmpty($Ascii)) { return -1 }
  $needle = [Text.Encoding]::Unicode.GetBytes($Ascii)
  if ($needle.Length -eq 0 -or $Haystack.Length -lt $needle.Length) { return -1 }
  $start = [Math]::Max(0, $StartByte)
  $limit = $Haystack.Length - $needle.Length
  for ($i = $start; $i -le $limit; $i++) {
    $ok = $true
    for ($j = 0; $j -lt $needle.Length; $j++) {
      if ($Haystack[$i + $j] -ne $needle[$j]) { $ok = $false; break }
    }
    if ($ok) { return $i }
  }
  return -1
}

function Test-EchoRhpContainsVersion([string]$RhpPath, [string]$Expected) {
  if (-not (Test-Path -LiteralPath $RhpPath)) { return $false }
  if ([string]::IsNullOrWhiteSpace($Expected)) { return $false }
  try {
    $bytes = [IO.File]::ReadAllBytes($RhpPath)
    foreach ($needleText in @(
      ("[[[OOO_RHP:" + $Expected + "]]]"),
      ("Doud v" + $Expected),
      ("Dood v" + $Expected),
      $Expected
    )) {
      if ((Find-EchoUtf16Ascii $bytes $needleText) -ge 0) { return $true }
    }
  } catch {}
  return $false
}

function Compare-EchoSemver([string]$A, [string]$B) {
  if ([string]::IsNullOrWhiteSpace($A)) { return -1 }
  if ([string]::IsNullOrWhiteSpace($B)) { return 1 }
  $a = $A.Split('.'); $b = $B.Split('.')
  for ($k = 0; $k -lt 3; $k++) {
    $ai = 0; $bi = 0
    if ($k -lt $a.Length) { [void][int]::TryParse($a[$k], [ref]$ai) }
    if ($k -lt $b.Length) { [void][int]::TryParse($b[$k], [ref]$bi) }
    if ($ai -ne $bi) {
      if ($ai -gt $bi) { return 1 }
      return -1
    }
  }
  return 0
}

function Get-EchoRhpMaxVersion([string]$RhpPath) {
  if (-not (Test-Path -LiteralPath $RhpPath)) { return $null }
  try {
    $bytes = [IO.File]::ReadAllBytes($RhpPath)
    $best = $null

    # Fast path: raw UTF-16LE [[[OOO_RHP:x.y.z]]] (same as du / server scan).
    # Avoid decoding the whole PE as Unicode + broad regex - that can throw/OOM on Windows.
    $from = 0
    while ($from -le ($bytes.Length - 22)) {
      $stamp = Find-EchoUtf16Ascii $bytes "[[[OOO_RHP:" $from
      if ($stamp -lt 0) { break }
      $end = Find-EchoUtf16Ascii $bytes "]]]" $stamp
      if ($end -gt $stamp) {
        $slice = [Text.Encoding]::Unicode.GetString($bytes, $stamp, ($end - $stamp))
        $m = [regex]::Match($slice, 'OOO_RHP:(\d+\.\d+\.\d+)')
        if ($m.Success) {
          $v = $m.Groups[1].Value
          if ($v -ne '1.0.0' -and (-not $best -or (Compare-EchoSemver $v $best) -gt 0)) { $best = $v }
        }
      }
      $from = $stamp + 2
    }

    # Doud v1.x.y boot banner (legacy Dood v still accepted)
    foreach ($bannerPrefix in @('Doud v', 'Dood v')) {
      $from = 0
      while ($from -le ($bytes.Length - 14)) {
        $dv = Find-EchoUtf16Ascii $bytes $bannerPrefix $from
        if ($dv -lt 0) { break }
        $tailLen = [Math]::Min(24, $bytes.Length - $dv)
        $tail = [Text.Encoding]::Unicode.GetString($bytes, $dv, $tailLen)
        $m = [regex]::Match($tail, ([regex]::Escape($bannerPrefix) + '(1\.\d+\.\d+)'))
        if ($m.Success) {
          $v = $m.Groups[1].Value
          if ($v -ne '1.0.0' -and (-not $best -or (Compare-EchoSemver $v $best) -gt 0)) { $best = $v }
        }
        $from = $dv + 2
      }
    }

    if ($best) { return $best }

    # Last resort: odd/even align decode for Dood / OOO_RHP only (no broad 1.x.y sweep).
    foreach ($align in @(0, 1)) {
      if ($bytes.Length -le $align) { continue }
      $len = $bytes.Length - $align
      if (($len % 2) -ne 0) { $len -= 1 }
      if ($len -lt 2) { continue }
      $slice = New-Object byte[] $len
      [Array]::Copy($bytes, $align, $slice, 0, $len)
      $text = [Text.Encoding]::Unicode.GetString($slice)
      foreach ($pattern in @('Doud v(1\.\d+\.\d+)', 'Dood v(1\.\d+\.\d+)', '\[\[\[OOO_RHP:(1\.\d+\.\d+)\]\]\]')) {
        foreach ($m in [regex]::Matches($text, $pattern)) {
          $v = $m.Groups[1].Value
          if ($v -eq '1.0.0') { continue }
          if (-not $best -or (Compare-EchoSemver $v $best) -gt 0) { $best = $v }
        }
      }
    }
    return $best
  } catch { return $null }
}

function Assert-EchoRhpVersion([string]$RhpPath, [string]$Expected) {
  if ([string]::IsNullOrWhiteSpace($Expected)) { return $true }
  $marker = $RhinoPluginMarkerVersion
  if ([string]::IsNullOrWhiteSpace($marker)) { $marker = $Expected }
  # Read stamp first (raw scan), then exact needles.
  $found = Get-EchoRhpMaxVersion $RhpPath
  if ($found -and $RhinoPluginMarkerCeiling -and ((Compare-EchoSemver $found $RhinoPluginMarkerCeiling) -gt 0)) {
    Write-Host "  Plugin version mismatch. Re-download Doud from $AppUrl${hub}." -ForegroundColor Red
    Write-Host "  (downloaded plugin v$found, this download wants v$RhinoPluginMarkerCeiling)" -ForegroundColor DarkYellow
    return $false
  }
  if ($found) {
    if ((Compare-EchoSemver $found $marker) -ge 0) { return $true }
    if ((Compare-EchoSemver $found $Expected) -ge 0) { return $true }
  }
  foreach ($needle in @($marker, $Expected)) {
    if (Test-EchoRhpContainsVersion $RhpPath $needle) { return $true }
  }
  Write-Host "  Plugin version mismatch. Re-download Doud from $AppUrl${hub}." -ForegroundColor Red
  if ($found) {
    Write-Host "  (downloaded plugin v$found, DoodSetup wants v$Expected)" -ForegroundColor DarkYellow
  } else {
    $size = 0
    try { if (Test-Path -LiteralPath $RhpPath) { $size = (Get-Item -LiteralPath $RhpPath).Length } } catch {}
    Write-Host "  (could not read a version stamp inside Ooo.Rhino.rhp, size=$size)" -ForegroundColor DarkYellow
  }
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
        } catch {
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
    if (-not ($norm.Contains("\\mcneel\\rhinoceros\\") -and $norm.EndsWith("\\ooo.rhino.rhp"))) { return $false }
    # Accept Dood folder or legacy "Ooo Echo" folder (pre-rename installs).
    return ($norm.Contains("\\dood (") -or $norm.Contains("\\ooo echo ("))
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
  reg add $base /v Name /t REG_SZ /d "Doud" /f 2>$null | Out-Null
  reg add $base /v EnglishName /t REG_SZ /d "Doud" /f 2>$null | Out-Null
  reg add $base /v Type /t REG_DWORD /d 2 /f 2>$null | Out-Null
  reg add $base /v Organization /t REG_SZ /d "Esi" /f 2>$null | Out-Null
  reg add $base /v IsDotNETPlugIn /t REG_DWORD /d 1 /f 2>$null | Out-Null
  reg add $base /v RegPath /t REG_SZ /d "\\\\HKEY_CURRENT_USER\\Software\\McNeel\\Rhinoceros\\$Major.0\\Plug-Ins\\$guid" /f 2>$null | Out-Null
  cmd.exe /c ('reg delete "' + $base + '\\CommandList" /f >nul 2>&1') | Out-Null
  Enable-EchoLoadProtection $Major
  if ($StartRhino) {
    [void](Invoke-RhinoMacro -RhinoExe $RhinoExe -WorkDir $env:TEMP -Macro "_-Exit" -TimeoutSec 60)
  }
  $ok = Test-EchoPluginInstalled $Major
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
  $legacyDir = Get-EchoRhinoLegacyInstallDir $Major
  $wasInstalled = Test-EchoPluginInstalled $Major
  Write-Host "  Installing for $Label..." -ForegroundColor Cyan
  Stop-EchoRhinoProcesses
  $existingRhp = Join-Path $installDir "Ooo.Rhino.rhp"
  $legacyRhp = Join-Path $legacyDir "Ooo.Rhino.rhp"
  if (-not (Wait-EchoFileWritable $existingRhp 25)) {
    Write-Host "  Close Rhino completely and retry." -ForegroundColor Red
    return $false
  }
  if ((Test-Path -LiteralPath $legacyRhp) -and -not (Wait-EchoFileWritable $legacyRhp 25)) {
    Write-Host "  Close Rhino completely and retry." -ForegroundColor Red
    return $false
  }

  if (-not (Ensure-EchoHostSession)) { return $false }

  $zipPath = Join-Path $env:TEMP ("dood-rhino-" + [guid]::NewGuid().ToString("n") + ".zip")
  $stageDir = Join-Path $env:TEMP ("dood-stage-" + [guid]::NewGuid().ToString("n"))
  if (-not $RhinoPluginChannel) { $RhinoPluginChannel = 'quiet' }
  $downloadUrl = "$AppUrl/api/rhino/download?version=$ApiVersion&format=zip&channel=$RhinoPluginChannel&_v=$EchoSetupVersion"

  try {
    Write-Host "  Downloading..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Force -Path $stageDir | Out-Null
    Invoke-WebRequest -Uri $downloadUrl -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 60
    Expand-Archive -Path $zipPath -DestinationPath $stageDir -Force
  } catch {
    Write-Host "  Download failed. Sign in at $AppUrl${hub} and try again." -ForegroundColor Red
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  } finally {
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
  }

  if (-not (Test-ValidPluginBundle $stageDir)) {
    Write-Host "  Download incomplete. Re-run DoudSetup." -ForegroundColor Red
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  }

  Remove-ExtraRhinoBundleFiles $stageDir
  $stageRhp = Join-Path $stageDir "Ooo.Rhino.rhp"
  if (-not (Assert-EchoRhpVersion $stageRhp $RhinoPluginMarkerVersion)) {
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  }

  Stop-EchoRhinoProcesses
  if (-not (Wait-EchoFileWritable $existingRhp 25)) {
    Write-Host "  Close Rhino completely and retry." -ForegroundColor Red
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
    return $false
  }
  if ((Test-Path -LiteralPath $legacyRhp) -and -not (Wait-EchoFileWritable $legacyRhp 25)) {
    Write-Host "  Close Rhino completely and retry." -ForegroundColor Red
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
    if ((Test-Path -LiteralPath $legacyDir) -and ($legacyDir -ne $installDir)) {
      Remove-Item -LiteralPath $legacyDir -Recurse -Force -ErrorAction SilentlyContinue
    }
  } catch {
    Write-Host "  Install failed. Close Rhino and retry." -ForegroundColor Red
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
  if (-not (Assert-EchoRhpVersion $rhp $RhinoPluginMarkerVersion)) { return $false }

  Write-Host "  Registering..." -ForegroundColor Cyan
  $ok = Install-EchoViaRegistry -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major

  if (-not $ok) {
    if (Install-EchoViaPlugInsLoad -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major) {
      $ok = $true
    }
  }

  if (-not $ok) {
    if (Install-EchoViaRegistry -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major -StartRhino) {
      $ok = $true
    }
  }

  if ($ok) {
    Disable-StaleYakEchoPackage
    if (-not (Test-EchoPluginInstalled $Major)) {
      $ok = Install-EchoViaRegistry -InstallDir $installDir -RhinoExe $RhinoExe -Major $Major
    }
    if ($ok) {
      Write-Host "  [OK] Rhino ready" -ForegroundColor Green
    }
    return $ok
  }

  Write-Host "  Could not register automatically. Open Rhino and drag Ooo.Rhino.rhp into the window." -ForegroundColor Yellow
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
    return $null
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
