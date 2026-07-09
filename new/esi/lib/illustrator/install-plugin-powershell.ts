/**
 * CEP install for Echo Illustrator (student path).
 * Window > Extensions > OOO History - no UXP Developer Tool required.
 */
export const ILLUSTRATOR_PLUGIN_INSTALL_PS = `
function Enable-EchoCepDebugMode {
  $versions = @('11', '12', '13')
  foreach ($v in $versions) {
    $key = 'HKCU:\\Software\\Adobe\\CSXS.' + $v
    try {
      New-Item -Path $key -Force | Out-Null
      Set-ItemProperty -Path $key -Name 'PlayerDebugMode' -Value '1' -Type String
      Write-Host ('  [OK] CEP debug enabled for CSXS.' + $v) -ForegroundColor Green
    } catch {
      Write-Host ('  [CEP] could not set CSXS.' + $v + ' registry') -ForegroundColor Yellow
    }
  }
}

function Install-EchoIllustratorPlugin {
  $cepRoot = Join-Path $env:APPDATA 'Adobe\\CEP\\extensions'
  $extDir = Join-Path $cepRoot 'com.esi.echo.illustrator'
  $zipPath = Join-Path $env:TEMP ('echo-illustrator-cep-' + [guid]::NewGuid().ToString('n') + '.zip')
  try {
    Write-Host '  [Illustrator] downloading CEP extension...' -ForegroundColor Cyan
    Invoke-WebRequest -Uri "$AppUrl/api/illustrator/download?format=cep" -Headers $script:AuthHeaders -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
    New-Item -ItemType Directory -Force -Path $cepRoot | Out-Null
    if (Test-Path $extDir) { Remove-Item -Recurse -Force $extDir }
    Expand-Archive -LiteralPath $zipPath -DestinationPath $cepRoot -Force
    $manifest = Join-Path $extDir 'CSXS\\manifest.xml'
    if (-not (Test-Path $manifest)) {
      Write-Host '  [Illustrator] CEP bundle invalid (missing manifest)' -ForegroundColor Red
      return $false
    }
    Enable-EchoCepDebugMode
    Write-Host ('  [OK] CEP extension -> ' + $extDir) -ForegroundColor Green
    Write-Host '  Quit and reopen Illustrator' -ForegroundColor Yellow
    Write-Host '  Window -> Extensions -> OOO History' -ForegroundColor Yellow
    Write-Host '  Save your .ai file, then Connect in the panel' -ForegroundColor Yellow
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
