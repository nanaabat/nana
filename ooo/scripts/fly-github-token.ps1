# Create FLY_API_TOKEN for GitHub Actions when Fly web UI is blocked (SSO).
# Usage: .\scripts\fly-github-token.ps1

$ErrorActionPreference = "Stop"

if (-not (Get-Command flyctl -ErrorAction SilentlyContinue)) {
  Write-Host "Install flyctl: winget install Fly-io.flyctl" -ForegroundColor Yellow
  exit 1
}

Write-Host "Fly.io org token for GitHub (SSO accounts cannot use the web token page)" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Browser login (if needed): flyctl auth login"
Write-Host "2. Your orgs:"
flyctl orgs list
Write-Host ""
Write-Host "3. Creating org deploy token (8760h) — copy ALL output for GitHub secret FLY_API_TOKEN"
Write-Host ""

flyctl tokens create org --name github-esi-test --expiry 8760h

Write-Host ""
Write-Host "GitHub → nanaabat/nana → Settings → Secrets → Actions → FLY_API_TOKEN" -ForegroundColor Green
Write-Host "Then re-run workflow: OOO Core deploy (Fly → esi-test)" -ForegroundColor Green
