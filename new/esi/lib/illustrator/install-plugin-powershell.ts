/**
 * Shared Illustrator plugin install (UPIA .ccx + UXP External + dev sideload fallback).
 * Used by lib/illustrator/install-script.ts and lib/echo/echo-setup-v2.ts.
 * Bump via lib/echo/echo-setup-bump-policy.ts (Illustrator + v2 together).
 *
 * ASCII-only strings in generated PowerShell (no em dash) for Windows PS 5.1 UTF-8 safety.
 */
export const ILLUSTRATOR_PLUGIN_INSTALL_PS = `
function Get-EchoUpiaPath {
  $candidates = @(
    (Join-Path $env:ProgramFiles "Common Files\\Adobe\\Adobe Desktop Common\\RemoteComponents\\UPI\\UnifiedPluginInstallerAgent\\UnifiedPluginInstallerAgent.exe"),
    (Join-Path \${env:ProgramFiles(x86)} "Common Files\\Adobe\\Adobe Desktop Common\\RemoteComponents\\UPI\\UnifiedPluginInstallerAgent\\UnifiedPluginInstallerAgent.exe")
  )
  foreach ($p in $candidates) {
    if (Test-Path $p) { return $p }
  }
  return $null
}

function Test-EchoUpiaInstallOk {
  param([string]$Output, [int]$ExitCode)
  if ($Output -like '*Failed to install*') { return $false }
  if ($Output -like '*status = -*') { return $false }
  if ($ExitCode -ne 0) { return $false }
  return $true
}

function Install-EchoIllustratorSideload {
  param([string]$ZipPath, [string]$Mode)
  $devDir = Join-Path (Join-Path $env:USERPROFILE ".esi") "echo-illustrator"
  $externalDir = Join-Path (Join-Path $env:APPDATA "Adobe\\UXP\\Plugins\\External") "com.esi.echo.illustrator_0.1.0"
  if ($Mode -eq 'external') {
    $target = $externalDir
  } else {
    $target = $devDir
  }
  try {
    if (Test-Path $target) { Remove-Item -Recurse -Force $target }
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Expand-Archive -LiteralPath $ZipPath -DestinationPath $target -Force
    Write-Host ('  [OK] Plugin extracted -> ' + $target) -ForegroundColor Green
    if ($Mode -eq 'external') {
      Write-Host '  Restart Illustrator - OOO History should appear under Plugins' -ForegroundColor Yellow
    } else {
      Write-Host ('  Plugins -> Development -> Load plugin -> select: ' + $target) -ForegroundColor Yellow
    }
    return $true
  } catch {
    $err = $_.Exception.Message
    Write-Host ('  [Illustrator] sideload (' + $Mode + ') failed: ' + $err) -ForegroundColor Red
    return $false
  }
}

function Install-EchoIllustratorPlugin {
  $ccxPath = Join-Path $env:TEMP ("echo-illustrator-" + [guid]::NewGuid().ToString("n") + ".ccx")
  $zipPath = Join-Path $env:TEMP ("echo-illustrator-" + [guid]::NewGuid().ToString("n") + ".zip")
  try {
    Write-Host '  [Illustrator] downloading plugin package...' -ForegroundColor Cyan
    Invoke-WebRequest -Uri "$AppUrl/api/illustrator/download?format=zip" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120

    $upia = Get-EchoUpiaPath
    if ($upia) {
      Write-Host '  [Illustrator] trying Adobe UPIA (.ccx)...' -ForegroundColor Cyan
      try {
        Invoke-WebRequest -Uri "$AppUrl/api/illustrator/download?format=ccx" -Headers $script:AuthHeaders -OutFile $ccxPath -UseBasicParsing -TimeoutSec 120
        $upiaOut = & $upia /install $ccxPath 2>&1 | Out-String
        if ($upiaOut.Trim()) { Write-Host $upiaOut.Trim() }
        if (Test-EchoUpiaInstallOk -Output $upiaOut -ExitCode $LASTEXITCODE) {
          Write-Host '  [OK] Illustrator plugin installed via UPIA' -ForegroundColor Green
          Write-Host '  Restart Illustrator, then open Plugins -> OOO History on a saved .ai' -ForegroundColor Yellow
          return $true
        }
        Write-Host '  [Illustrator] UPIA could not install beta ccx - using folder sideload' -ForegroundColor Yellow
      } catch {
        $err = $_.Exception.Message
        Write-Host ('  [Illustrator] UPIA error: ' + $err) -ForegroundColor Yellow
      }
    } else {
      Write-Host '  [Illustrator] UPIA not found - using folder sideload' -ForegroundColor Yellow
    }

    Write-Host '  [Illustrator] installing to UXP External folder...' -ForegroundColor Cyan
    if (Install-EchoIllustratorSideload -ZipPath $zipPath -Mode 'external') { return $true }

    Write-Host '  [Illustrator] trying dev sideload folder...' -ForegroundColor Cyan
    return (Install-EchoIllustratorSideload -ZipPath $zipPath -Mode 'dev')
  } catch {
    $err = $_.Exception.Message
    Write-Host ('  [Illustrator] install failed: ' + $err) -ForegroundColor Red
    return $false
  } finally {
    Remove-Item -LiteralPath $ccxPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
  }
}
`;
