/**
 * Shared Illustrator plugin install (UPIA .ccx + dev sideload fallback).
 * Used by lib/illustrator/install-script.ts and lib/echo/echo-setup-v2.ts.
 * Bump via lib/echo/echo-setup-bump-policy.ts (Illustrator + v2 together).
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

function Install-EchoIllustratorPlugin {
  $installDir = Join-Path (Join-Path $env:USERPROFILE ".esi") "echo-illustrator"
  $ccxPath = Join-Path $env:TEMP ("echo-illustrator-" + [guid]::NewGuid().ToString("n") + ".ccx")
  $zipPath = Join-Path $env:TEMP ("echo-illustrator-" + [guid]::NewGuid().ToString("n") + ".zip")
  try {
    Write-Host "  [Illustrator] downloading plugin package..." -ForegroundColor Cyan
    Invoke-WebRequest -Uri "$AppUrl/api/illustrator/download?format=ccx" -Headers $script:AuthHeaders -OutFile $ccxPath -UseBasicParsing -TimeoutSec 120
    $upia = Get-EchoUpiaPath
    if ($upia) {
      Write-Host "  [Illustrator] installing via Adobe UPIA..." -ForegroundColor Cyan
      $proc = Start-Process -FilePath $upia -ArgumentList @("/install", $ccxPath) -Wait -PassThru -NoNewWindow
      if ($proc.ExitCode -eq 0) {
        Write-Host "  [OK] Illustrator plugin installed" -ForegroundColor Green
        Write-Host "  Restart Illustrator, then open Plugins -> OOO History on a saved .ai" -ForegroundColor Yellow
        return $true
      }
      Write-Host "  [Illustrator] UPIA exit $($proc.ExitCode) — trying dev sideload fallback" -ForegroundColor Yellow
    } else {
      Write-Host "  [Illustrator] UPIA not found — using dev sideload fallback" -ForegroundColor Yellow
    }
    Invoke-WebRequest -Uri "$AppUrl/api/illustrator/download?format=zip" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
    if (Test-Path $installDir) { Remove-Item -Recurse -Force $installDir }
    New-Item -ItemType Directory -Force -Path $installDir | Out-Null
    Expand-Archive -LiteralPath $zipPath -DestinationPath $installDir -Force
    Write-Host "  [OK] Plugin extracted -> $installDir" -ForegroundColor Green
    Write-Host "  Plugins -> Development -> Load plugin -> select that folder" -ForegroundColor Yellow
    return $true
  } catch {
    Write-Host "  [Illustrator] install failed: $($_.Exception.Message)" -ForegroundColor Red
    return $false
  } finally {
    Remove-Item -LiteralPath $ccxPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
  }
}
`;
