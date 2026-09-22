$ErrorActionPreference = "Stop"
$env:OOO_API = "http://127.0.0.1:8080"
$env:OOO_MVP1B = "1"
$env:OOO_SESSION_TEST_WATCH = "0"
try { Invoke-WebRequest "http://127.0.0.1:8080/health" -UseBasicParsing -TimeoutSec 3 | Out-Null }
catch { throw "Start Core first: cargo run -p ooo-cli -- serve --port 8080" }
Remove-Item "$env:LOCALAPPDATA\Ooo\selftest-last.json","$env:LOCALAPPDATA\Ooo\session-test-last.json" -ErrorAction SilentlyContinue
Write-Host "Launching Rhino. In the command line type:"
Write-Host "  OooSelfTest"
Write-Host "  OooManualSessionTest"
Write-Host "Reports will appear in %LOCALAPPDATA%\Ooo\selftest-last.json and session-test-last.json"
Start-Process "C:\Program Files\Rhino 8\System\Rhino.exe"
