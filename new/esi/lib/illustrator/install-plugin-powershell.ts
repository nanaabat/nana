/**
 * CEP install for Dood on Illustrator (student path).
 * The panel auto-opens with Illustrator (manifest StartOn); Window > Extensions > Dood is the fallback.
 * No UXP Developer Tool required.
 */
export const ILLUSTRATOR_PLUGIN_INSTALL_PS = `
function Enable-EchoCepDebugMode {
  # Unsigned CEP bundles load only with PlayerDebugMode per CSXS runtime (Illustrator 2023 -> 2026).
  $versions = @('11', '12', '13', '14')
  foreach ($v in $versions) {
    $key = 'HKCU:\\Software\\Adobe\\CSXS.' + $v
    try {
      New-Item -Path $key -Force | Out-Null
      Set-ItemProperty -Path $key -Name 'PlayerDebugMode' -Value '1' -Type String
      Set-ItemProperty -Path $key -Name 'LogLevel' -Value '1' -Type String -ErrorAction SilentlyContinue
      Write-Host ('  [OK] CEP debug enabled for CSXS.' + $v) -ForegroundColor Green
    } catch {
      Write-Host ('  [CEP] could not set CSXS.' + $v + ' registry') -ForegroundColor Yellow
    }
  }
}

function Install-EchoIllustratorPlugin {
  $cepRoot = Join-Path $env:APPDATA 'Adobe\\CEP\\extensions'
  $extDir = Join-Path $cepRoot 'com.esi.echo.illustrator'
  $zipPath = Join-Path $env:TEMP ('dood-illustrator-cep-' + [guid]::NewGuid().ToString('n') + '.zip')
  try {
    $running = Get-Process -Name 'Illustrator' -ErrorAction SilentlyContinue
    if ($running) {
      Write-Host '  [Illustrator] Illustrator is open. The new panel loads after you quit and reopen it.' -ForegroundColor Yellow
    }
    Write-Host '  [Illustrator] downloading the Doud panel...' -ForegroundColor Cyan
    Invoke-WebRequest -Uri "$AppUrl/api/illustrator/download?format=cep" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
    New-Item -ItemType Directory -Force -Path $cepRoot | Out-Null
    if (Test-Path $extDir) { Remove-Item -Recurse -Force $extDir }
    Expand-Archive -LiteralPath $zipPath -DestinationPath $cepRoot -Force
    $manifest = Join-Path $extDir 'CSXS\\manifest.xml'
    if (-not (Test-Path $manifest)) {
      Write-Host '  [Illustrator] Doud bundle invalid (missing manifest)' -ForegroundColor Red
      return $false
    }
    Enable-EchoCepDebugMode
    Write-Host ('  [OK] Doud panel -> ' + $extDir) -ForegroundColor Green
    Write-Host '  Quit and reopen Illustrator. Doud opens by itself.' -ForegroundColor Yellow
    Write-Host '  If it does not: Window -> Extensions -> Doud' -ForegroundColor Yellow
    Write-Host '  Open a file; previously connected files reconnect on their own.' -ForegroundColor Yellow
    return $true
  } catch {
    $err = $_.Exception.Message
    Write-Host ('  [Illustrator] install failed: ' + $err) -ForegroundColor Red
    return $false
  } finally {
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
  }
}
`;
