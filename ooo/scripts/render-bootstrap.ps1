# One-time Render + GitHub secrets setup for ooo-esi-test.
# Run from repo root: .\ooo\scripts\render-bootstrap.ps1

$ErrorActionPreference = "Stop"
$RenderUrl = "https://ooo-esi-test.onrender.com"
$BlueprintUrl = "https://dashboard.render.com/blueprints"

Write-Host ""
Write-Host "=== OOO Core on Render (esi-test) ===" -ForegroundColor Cyan
Write-Host ""

# Generate shared auth secret if not provided
$secret = $env:OOO_CORE_AUTH_SECRET
if (-not $secret) {
  $secret = [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
  Write-Host "Generated OOO_CORE_AUTH_SECRET (save this for Render dashboard):" -ForegroundColor Yellow
  Write-Host $secret
  Write-Host ""
}

if (Get-Command gh -ErrorAction SilentlyContinue) {
  Write-Host "Setting GitHub secrets..." -ForegroundColor Green
  gh secret set ESI_TEST_OOO_CORE_URL --body $RenderUrl
  gh secret set ESI_TEST_OOO_CORE_AUTH_SECRET --body $secret
  Write-Host "  ESI_TEST_OOO_CORE_URL = $RenderUrl"
  Write-Host "  ESI_TEST_OOO_CORE_AUTH_SECRET = (set)"
} else {
  Write-Host "Install GitHub CLI (gh) to auto-set secrets, or add manually:" -ForegroundColor Yellow
  Write-Host "  ESI_TEST_OOO_CORE_URL = $RenderUrl"
  Write-Host "  ESI_TEST_OOO_CORE_AUTH_SECRET = <secret above>"
}

Write-Host ""
Write-Host "NEXT: Create Render service (one-time, ~5 min)" -ForegroundColor Cyan
Write-Host "  1. Open: $BlueprintUrl"
Write-Host "  2. Connect repo: nanaabat/nana"
Write-Host "  3. Blueprint path: render.yaml (repo root)"
Write-Host "  4. When prompted, set OOO_CORE_AUTH_SECRET to the secret above"
Write-Host "  5. Apply and wait for deploy (~10-15 min first Docker build)"
Write-Host ""
Write-Host "Verify:" -ForegroundColor Cyan
Write-Host "  curl $RenderUrl/health"
Write-Host ""
Write-Host "Then sync Vercel (triggers esi-test redeploy with Render URL):" -ForegroundColor Cyan
Write-Host "  gh workflow run esi-web-deploy-test.yml --ref staging"
Write-Host ""

Start-Process $BlueprintUrl
