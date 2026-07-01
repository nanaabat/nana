# MVP 1A preflight - machine + OOO Core + Rhino plugin build.
# Usage: .\scripts\mvp1a-preflight.ps1
#        .\scripts\mvp1a-preflight.ps1 -SkipMvp0 -BuildRhino

param(
    [string]$OooApi = "http://127.0.0.1:8080",
    [switch]$SkipMvp0,
    [switch]$BuildRhino
)

$ErrorActionPreference = "Continue"
$Root = Split-Path -Parent $PSScriptRoot
$Failed = 0

function Pass($msg) { Write-Host "[PASS] $msg" -ForegroundColor Green }
function Fail($msg) { Write-Host "[FAIL] $msg" -ForegroundColor Red; $script:Failed++ }
function Warn($msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  MVP 1A Preflight" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "1. Toolchain..." -ForegroundColor Yellow
if (Get-Command cargo -ErrorAction SilentlyContinue) { Pass "cargo found" } else { Fail "cargo not found - install Rust" }

Write-Host "2. .NET SDK (Rhino connector)..." -ForegroundColor Yellow
$dotnetOk = $false
try {
    $dv = dotnet --version 2>$null
    if ($dv) { Pass ".NET SDK $dv"; $dotnetOk = $true }
} catch { }
if (-not $dotnetOk) {
    Fail ".NET SDK not found - install from https://dotnet.microsoft.com/download"
    Write-Host "       Required to build Ooo.Rhino.rhp" -ForegroundColor Gray
}

Write-Host "3. OOO Core at $OooApi ..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "$OooApi/health" -TimeoutSec 5
    if ($health.status -eq "ok") { Pass "OOO Core health ok" } else { Fail "health not ok" }
} catch {
    Fail "OOO Core not reachable - run: cargo run -p ooo-cli -- serve --port 8080"
}

if (-not $SkipMvp0) {
    Write-Host "4. MVP 0 tests (API + replay)..." -ForegroundColor Yellow
    Push-Location $Root
    & cargo test -p ooo-replay --test mvp0_exit 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { Pass "mvp0_exit scenarios" } else { Fail "mvp0_exit scenarios" }
    & cargo test -p ooo-api mvp0_api_flow 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { Pass "mvp0_api_flow" } else { Fail "mvp0_api_flow" }
    Pop-Location
} else {
    Warn "Skipped MVP 0 cargo tests (-SkipMvp0)"
}

Write-Host "5. MVP 1A API smoke..." -ForegroundColor Yellow
& "$Root\scripts\mvp1a-api-smoke.ps1" -OooApi $OooApi
if ($LASTEXITCODE -ne 0) { $Failed++ } else { Pass "mvp1a-api-smoke" }

if ($BuildRhino -and $dotnetOk) {
    Write-Host "6. Build OOO for Rhino..." -ForegroundColor Yellow
    $buildScript = Join-Path $Root "connectors\ooo-for-rhino\scripts\build.ps1"
    & $buildScript
    if ($LASTEXITCODE -eq 0) {
        $binRoot = Join-Path $Root "connectors\ooo-for-rhino\src\Ooo.Rhino\bin"
        $rhp = Get-ChildItem -Recurse -Filter "Ooo.Rhino.rhp" $binRoot -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($rhp) {
            Pass "Built $($rhp.FullName)"
            Write-Host ""
            Write-Host "Install: Rhino _PlugInManager -> Install -> $($rhp.FullName)" -ForegroundColor Cyan
        } else {
            Warn "Build OK but .rhp not found - load dll via PlugInManager if needed"
        }
    } else {
        Fail "Rhino connector build failed"
    }
} elseif ($BuildRhino -and -not $dotnetOk) {
    Fail "Cannot build Rhino plugin without .NET SDK"
} else {
    Warn "Skipped Rhino build (pass -BuildRhino after .NET SDK installed)"
}

Write-Host ""
if ($Failed -eq 0) {
    Write-Host "MVP 1A preflight PASSED - see docs/mvp1a-live-test-prep.md for Rhino steps" -ForegroundColor Green
    exit 0
}
Write-Host "MVP 1A preflight FAILED ($Failed check(s))" -ForegroundColor Red
exit 1
