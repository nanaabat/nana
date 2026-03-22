<#
.SYNOPSIS
  Publish desktop artifacts to a GitHub Release.

  Handles:
  - Stale release rows vs moving tags (delete + recreate).
  - Eventual consistency: uploads.github.com often 404s if upload runs immediately after create — wait/poll + retries.
  - Fallback: POST assets via REST upload_url if gh release upload keeps failing.

  Prerequisite: workflow "Move channel git tag" runs before this.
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

# --- Delete existing release (keep tag) ---
$null = & gh release view $TagName --repo $Repository 2>&1
if ($LASTEXITCODE -eq 0) {
  Write-Host "Deleting existing release $TagName (git tag is kept; recreated next)"
  & gh release delete $TagName --repo $Repository --yes
  if ($LASTEXITCODE -ne 0) {
    throw "gh release delete failed with exit code $LASTEXITCODE"
  }
}

# --- Create release ---
Write-Host "Creating release $TagName"
$createArgs = @(
  "release", "create", $TagName,
  "--repo", $Repository,
  "--title", $title,
  "--notes", "Automated desktop build."
)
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

# --- Wait until GitHub serves the release for uploads (avoids uploads.github.com 404 right after create) ---
$apiPath = "repos/$Repository/releases/tags/$TagName"
$pollDeadline = [DateTime]::UtcNow.AddSeconds(120)
$pollOk = $false
while ([DateTime]::UtcNow -lt $pollDeadline) {
  $null = & gh api $apiPath 2>&1
  if ($LASTEXITCODE -eq 0) {
    $pollOk = $true
    break
  }
  Write-Host "Release API not ready yet, waiting 3s..."
  Start-Sleep -Seconds 3
}
if (-not $pollOk) {
  throw "Timed out waiting for GET $apiPath (release not visible after create)"
}

# Extra settle time — uploads endpoint often lags the metadata GET.
Write-Host "Waiting 12s for uploads.github.com to accept assets..."
Start-Sleep -Seconds 12

function Invoke-GhReleaseUploadPerFileWithRetry {
  param(
    [string[]]$FilePaths,
    [int]$MaxAttemptsPerFile = 10
  )
  foreach ($single in $FilePaths) {
    $baseName = [System.IO.Path]::GetFileName($single)
    $done = $false
    for ($a = 1; $a -le $MaxAttemptsPerFile; $a++) {
      $uploadArgs = @("release", "upload", $TagName, $single, "--clobber", "--repo", $Repository)
      & gh @uploadArgs
      if ($LASTEXITCODE -eq 0) {
        $done = $true
        break
      }
      $wait = [Math]::Min(60, 5 + ($a * 4))
      Write-Host "  $baseName : gh upload attempt $a/$MaxAttemptsPerFile failed ($LASTEXITCODE) — wait ${wait}s"
      Start-Sleep -Seconds $wait
    }
    if (-not $done) {
      Write-Host "Giving up on gh for $baseName after $MaxAttemptsPerFile attempts"
      return $false
    }
  }
  return $true
}

Write-Host "Uploading $($files.Count) file(s) to $TagName via gh (one file at a time, --clobber)"
$ok = Invoke-GhReleaseUploadPerFileWithRetry -FilePaths ([string[]]$files)
if ($ok) {
  Write-Host "Done."
  exit 0
}

# --- Fallback: REST upload (delete-then-post; avoids 422 and gh upload quirks) ---
Write-Host "gh release upload failed after retries; falling back to REST upload_url..."
$releaseJson = & gh api $apiPath
if ($LASTEXITCODE -ne 0) {
  throw "gh api $apiPath failed; cannot use REST fallback"
}
$release = $releaseJson | ConvertFrom-Json
if (-not $release.upload_url) {
  throw "Release JSON missing upload_url"
}

$uploadBase = [string]$release.upload_url
if ($uploadBase -notmatch '\{\?name,label\}$') {
  throw "Unexpected upload_url format: $uploadBase"
}

# Remove any existing assets with the same filenames (422 if we skip this).
Write-Host "Clearing $($files.Count) asset name(s) on release $($release.id) (if present)..."
$assetsJson = & gh api "repos/$Repository/releases/$($release.id)/assets" 2>&1
if ($LASTEXITCODE -eq 0) {
  $wantNames = [System.Collections.Generic.HashSet[string]]::new()
  foreach ($f in $files) { [void]$wantNames.Add([System.IO.Path]::GetFileName($f)) }
  $assets = @($assetsJson | ConvertFrom-Json)
  foreach ($asset in $assets) {
    if ($wantNames.Contains($asset.name)) {
      Write-Host "DELETE asset $($asset.name) id=$($asset.id)"
      $null = & gh api -X DELETE "repos/$Repository/releases/assets/$($asset.id)"
      Start-Sleep -Milliseconds 500
    }
  }
}
Start-Sleep -Seconds 5

$headers = @{
  "Authorization"        = "Bearer $env:GITHUB_TOKEN"
  "Accept"               = "application/vnd.github+json"
  "X-GitHub-Api-Version" = "2022-11-28"
}

foreach ($file in $files) {
  $name = [System.IO.Path]::GetFileName($file)
  $posted = $false
  for ($t = 1; $t -le 8; $t++) {
    $rj = & gh api $apiPath
    if ($LASTEXITCODE -ne 0) {
      throw "gh api $apiPath failed while refreshing upload URL (try $t)"
    }
    $relFresh = $rj | ConvertFrom-Json
    if (-not $relFresh.upload_url) {
      throw "Release JSON missing upload_url after refresh"
    }
    $base = [string]$relFresh.upload_url
    $enc = [uri]::EscapeDataString($name)
    $uri = $base.Replace("{?name,label}", "?name=$enc")
    try {
      Write-Host "REST POST $name (try $t)"
      $resp = Invoke-WebRequest -Uri $uri -Method Post -Headers $headers -InFile $file `
        -ContentType "application/octet-stream" -UseBasicParsing
      if ($resp.StatusCode -in @(200, 201)) {
        $posted = $true
        break
      }
    }
    catch {
      $code = $null
      if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
      Write-Host "REST POST failed: $code — $($_.Exception.Message)"
      if ($t -eq 8) { throw }
      Start-Sleep -Seconds ([Math]::Min(45, 4 + 5 * $t))
    }
  }
  if (-not $posted) {
    throw "REST upload failed for $name after retries"
  }
}

Write-Host "Done (REST fallback)."
