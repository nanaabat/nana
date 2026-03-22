<#
.SYNOPSIS
  Upload desktop build artifacts to a GitHub Release without softprops/action-gh-release
  delete-before-upload (avoids sporadic 404 Not Found on DELETE /releases/assets/{id}).

  Uses: gh release upload <tag> ... --clobber
  Requires: gh (preinstalled on GitHub-hosted runners), GITHUB_TOKEN in env.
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
# gh prefers GH_TOKEN; map so CLI always authenticates.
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

# Ensure a release exists for this tag (moving tags: release may already exist).
$null = & gh release view $TagName --repo $Repository 2>&1
if ($LASTEXITCODE -ne 0) {
  $title = if ($ReleaseTitle) { $ReleaseTitle } else { "Esi Desktop — $TagName" }
  Write-Host "Creating release $TagName"
  $createArgs = @(
    "release", "create", $TagName,
    "--repo", $Repository,
    "--title", $title,
    "--notes", "Automated desktop build."
  )
  if ($TargetSha) {
    $createArgs += @("--target", $TargetSha)
  }
  & gh @createArgs
  if ($LASTEXITCODE -ne 0) {
    throw "gh release create failed with exit code $LASTEXITCODE"
  }
}

Write-Host "Uploading $($files.Count) file(s) to $TagName (--clobber)"
# --clobber replaces same-named assets without DELETE /assets/{id} (avoids 404 races).
$uploadArgs = @("release", "upload", $TagName) + [string[]]$files + @("--clobber", "--repo", $Repository)
& gh @uploadArgs

if ($LASTEXITCODE -ne 0) {
  throw "gh release upload failed with exit code $LASTEXITCODE"
}

Write-Host "Done."
