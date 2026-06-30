# MVP 0 exit test suite — run before starting MVP 1 (Rhino).
# Usage: .\scripts\mvp0-test-suite.ps1

$ErrorActionPreference = "Stop"
# Cargo writes to stderr; do not treat as terminating errors.
$script:PrevEap = $ErrorActionPreference
function Invoke-Cargo {
    $ErrorActionPreference = "Continue"
    & cargo @args 2>&1 | Out-Null
    $code = $LASTEXITCODE
    $ErrorActionPreference = $script:PrevEap
    return $code
}
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$Failed = 0

function Pass($msg) { Write-Host "[PASS] $msg" -ForegroundColor Green }
function Fail($msg) { Write-Host "[FAIL] $msg" -ForegroundColor Red; $script:Failed++ }

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  OOO MVP 0 Exit Test Suite" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. Rust unit + integration tests
Write-Host "1. Cargo test (workspace)..." -ForegroundColor Yellow
if ((Invoke-Cargo test --workspace) -eq 0) { Pass "cargo test --workspace" } else { Fail "cargo test --workspace" }

# 2. MVP 0 scenario tests (explicit)
Write-Host "2. MVP 0 scenario tests..." -ForegroundColor Yellow
if ((Invoke-Cargo test -p ooo-replay --test mvp0_exit) -eq 0) { Pass "ooo-replay mvp0_exit scenarios" } else { Fail "ooo-replay mvp0_exit scenarios" }

# 3. API integration
Write-Host "3. API integration..." -ForegroundColor Yellow
if ((Invoke-Cargo test -p ooo-api mvp0_api_flow) -eq 0) { Pass "ooo-api mvp0_api_flow" } else { Fail "ooo-api mvp0_api_flow" }

# 4. CLI validate fixtures
Write-Host "4. CLI validate all examples..." -ForegroundColor Yellow
$validateOk = $true
foreach ($f in Get-ChildItem examples\*.json) {
    if ($f.Name -like "expected-*") { continue }
    if ($f.Name -eq "submit-record-request.json") { continue }
    if ((Invoke-Cargo run -q -p ooo-cli -- validate --file $f.FullName) -ne 0) { $validateOk = $false; Fail "validate $($f.Name)" }
}
if ($validateOk) { Pass "all example records validate" }

# 5. CLI memory loop
Write-Host "5. CLI end-to-end loop..." -ForegroundColor Yellow
$DemoDir = Join-Path $env:TEMP "ooo-mvp0-cli-$(Get-Random)"
if (Test-Path $DemoDir) { Remove-Item -Recurse -Force $DemoDir }
Invoke-Cargo run -q -p ooo-cli -- project init --dir $DemoDir --project-id proj_01JYPROJ0001 | Out-Null
foreach ($file in @("bootstrap-record.json", "genesis-record.json", "record-minimal.json")) {
    if ((Invoke-Cargo run -q -p ooo-cli -- submit --project-dir $DemoDir --file "examples\$file") -ne 0) { Fail "CLI submit $file"; break }
}
$ErrorActionPreference = "Continue"
$configJson = & cargo run -q -p ooo-cli -- config get --project-dir $DemoDir --at rec_01JYWALLCREATE01 2>&1 | Out-String
$ErrorActionPreference = $script:PrevEap
if ($configJson -match '"matrix"' -and $configJson -match '0\.0,\s*0\.0,\s*1\.0') {
    Pass "CLI replay at create (identity transform)"
} else {
    Fail "CLI replay at create"
}
$ErrorActionPreference = "Continue"
$diffJson = & cargo run -q -p ooo-cli -- config diff --project-dir $DemoDir --from rec_01JYWALLCREATE01 --to head 2>&1 | Out-String
$ErrorActionPreference = $script:PrevEap
if ($diffJson -match 'spatial') { Pass "CLI config diff" } else { Fail "CLI config diff" }
Remove-Item -Recurse -Force $DemoDir -ErrorAction SilentlyContinue

# 6. API demo script
Write-Host "6. API demo script..." -ForegroundColor Yellow
& "$Root\scripts\demo-phase0-api.ps1" 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) { Pass "demo-phase0-api.ps1" } else { Fail "demo-phase0-api.ps1" }

# 7. Release perf (optional — skip if slow)
Write-Host "7. Release perf check (100-record replay)..." -ForegroundColor Yellow
if ((Invoke-Cargo test -p ooo-replay --test mvp0_exit scenario_replay_100_records_performance --release) -eq 0) { Pass "replay 100 records under 2s (release)" } else {
    Write-Host "[WARN] release perf test failed - run: cargo test -p ooo-replay --test mvp0_exit scenario_replay_100_records_performance --release" -ForegroundColor DarkYellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
if ($Failed -eq 0) {
    Write-Host "  MVP 0 EXIT: ALL CHECKS PASSED" -ForegroundColor Green
    Write-Host "  Safe to start MVP 1 (Rhino 1A)" -ForegroundColor Green
} else {
    Write-Host "  MVP 0 EXIT: $Failed CHECK(S) FAILED" -ForegroundColor Red
    Write-Host "  Do not start MVP 1 until fixed." -ForegroundColor Red
    exit 1
}
Write-Host "========================================" -ForegroundColor Cyan
