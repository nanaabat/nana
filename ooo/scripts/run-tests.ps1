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
Write-Host "All checks passed." -ForegroundColor Green
