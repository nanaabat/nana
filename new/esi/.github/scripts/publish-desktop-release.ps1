<#
.SYNOPSIS
  Publish desktop artifacts to a GitHub Release.

  Why not softprops/action-gh-release?
  - DELETE /releases/assets/{id} can 404 (race / stale id).
  Why not only gh release upload --clobber?
  - uploads.github.com can 404 if the Release row is stale vs the tag (moving tags like desktop-test).

  This script:
  1) Deletes an existing release for the tag (keeps the git tag).
  2) Creates a fresh release (--verify-tag after workflow force-pushed the tag, or --target as fallback).
  3) gh release upload ... --clobber

  Prerequisite: workflow step "Move channel git tag" should run before this so the tag points at ${{ github.sha }}.
#>
param(
  [Parameter(Mandatory = $true)][string]$Repository,
  [Parameter(Mandatory = $true)][string]$TagName,
  [Parameter(Mandatory = $true)][string]$DistDir,
  [Parameter(Mandatory = $false)][string]$ReleaseTitle = "",
  [Parameter(Mandatory = $false)][string]$TargetSha = ""
)

$ErrorActionPreference = "Stop"

if (-not $env:GITHUB_TOKEN) {
  throw "GITHUB_TOKEN is not set."
}
if (-not $env:GH_TOKEN) {
  $env:GH_TOKEN = $env:GITHUB_TOKEN
}

if (-not (Test-Path $DistDir)) {
  throw "Dist directory not found: $DistDir"
}

$dist = (Resolve-Path $DistDir).Path

$files = [System.Collections.Generic.List[string]]::new()

foreach ($rel in @("latest.yml", "latest-x64.yml")) {
  $p = Join-Path $dist $rel
  if (Test-Path $p) { $files.Add((Resolve-Path $p).Path) }
}

$x64Latest = Join-Path $dist "x64\latest.yml"
if (Test-Path $x64Latest) { $files.Add((Resolve-Path $x64Latest).Path) }

Get-ChildItem -Path $dist -Filter "*.exe" -Recurse -File -ErrorAction SilentlyContinue |
  ForEach-Object { $files.Add($_.FullName) }

Get-ChildItem -Path $dist -Filter "*.blockmap" -Recurse -File -ErrorAction SilentlyContinue |
  ForEach-Object { $files.Add($_.FullName) }

if ($files.Count -eq 0) {
  throw "No artifacts found under $dist (expected yml, exe, blockmap)."
}

$title = if ($ReleaseTitle) { $ReleaseTitle } else { "Esi Desktop — $TagName" }

# Drop stale release metadata so upload URLs match a live release (fixes HTTP 404 on asset upload).
$null = & gh release view $TagName --repo $Repository 2>&1
if ($LASTEXITCODE -eq 0) {
  Write-Host "Deleting existing release $TagName (git tag is kept; recreated next)"
  & gh release delete $TagName --repo $Repository --yes
  if ($LASTEXITCODE -ne 0) {
    throw "gh release delete failed with exit code $LASTEXITCODE"
  }
}

Write-Host "Creating release $TagName"
$createArgs = @(
  "release", "create", $TagName,
  "--repo", $Repository,
  "--title", $title,
  "--notes", "Automated desktop build."
)
# Prefer verify-tag when workflow already force-pushed the tag to this build.
$createArgsVerify = $createArgs + @("--verify-tag")
& gh @createArgsVerify
if ($LASTEXITCODE -ne 0 -and $TargetSha) {
  Write-Host "Create with --verify-tag failed; retrying with --target $TargetSha"
  $createArgsTarget = $createArgs + @("--target", $TargetSha)
  & gh @createArgsTarget
}
if ($LASTEXITCODE -ne 0) {
  throw "gh release create failed with exit code $LASTEXITCODE"
}

Write-Host "Uploading $($files.Count) file(s) to $TagName (--clobber)"
$uploadArgs = @("release", "upload", $TagName) + [string[]]$files + @("--clobber", "--repo", $Repository)
& gh @uploadArgs

if ($LASTEXITCODE -ne 0) {
  throw "gh release upload failed with exit code $LASTEXITCODE"
}

Write-Host "Done."
