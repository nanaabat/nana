# Commit and push OOO changes to github.com/nanaabat/nana
param(
    [Parameter(Mandatory = $true)]
    [string]$Message
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
if (-not (Test-Path "$Root\.git")) {
    $Root = "C:\Users\nanaa\OneDrive\Desktop\nana"
}
Set-Location $Root

git pull origin main
git add ooo/
$status = git status --porcelain ooo/
if (-not $status) {
    Write-Host "No changes under ooo/ to commit." -ForegroundColor Yellow
    exit 0
}
git commit -m $Message
git push origin main
Write-Host "Pushed to https://github.com/nanaabat/nana" -ForegroundColor Green
