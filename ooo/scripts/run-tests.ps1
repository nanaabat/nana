# Run OOO Rust tests (Step 0). Requires Rust + MSVC Build Tools on Windows.
$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

Write-Host "OOO Step 0 tests" -ForegroundColor Cyan
cargo test --workspace --all-targets
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "CLI smoke:" -ForegroundColor Cyan
cargo run -p ooo-cli -- validate --file examples/record-minimal.json

Write-Host ""
Write-Host "MVP 0 scenarios:" -ForegroundColor Cyan
cargo test -p ooo-replay --test mvp0_exit
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "API integration:" -ForegroundColor Cyan
cargo test -p ooo-api mvp0_api_flow
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "For full MVP 0 gate run: .\scripts\mvp0-test-suite.ps1" -ForegroundColor DarkGray
Write-Host "All checks passed." -ForegroundColor Green
