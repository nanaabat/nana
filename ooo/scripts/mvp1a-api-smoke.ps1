# MVP 1A API smoke — project + genesis + history list (no Rhino).
# Usage: .\scripts\mvp1a-api-smoke.ps1

param(
    [string]$OooApi = "http://127.0.0.1:8080"
)

$ErrorActionPreference = "Stop"
$base = $OooApi.TrimEnd("/")

function Post-Json($uri, $body) {
    return Invoke-RestMethod -Method Post -Uri $uri -ContentType "application/json" -Body ($body | ConvertTo-Json -Depth 20)
}

Write-Host "MVP 1A API smoke → $base" -ForegroundColor Cyan

$health = Invoke-RestMethod -Uri "$base/health" -TimeoutSec 10
if ($health.status -ne "ok") { throw "health failed" }

$proj = Post-Json "$base/v1/projects" @{ name = "mvp1a-smoke-$(Get-Date -Format 'HHmmss')" }
$projectId = $proj.project_id
Write-Host "  project_id: $projectId"

$bootstrapId = "rec_mvp1a_smoke_$(Get-Random -Maximum 99999)"
$bootstrap = @{
    id = $bootstrapId
    project_id = $projectId
    timeline_id = "tl_main"
    predecessors = @($bootstrapId)
    timestamp = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    transaction = @{ kind = "atomic"; label = "MVP 1A smoke genesis" }
    provenance = @{ actor = "mvp1a-smoke"; tool = "script" }
    status = "confirmed"
}
$sub = Post-Json "$base/v1/projects/$projectId/records" $bootstrap
Write-Host "  genesis head: $($sub.timeline_head)"

$history = Invoke-RestMethod -Uri "$base/v1/projects/$projectId/history?timeline=tl_main"
$count = @($history.entries).Count
Write-Host "  history entries: $count"

if ($count -lt 1) { throw "expected at least 1 history entry" }

$first = $history.entries[0]
if (-not $first.record_id) { throw "history entry missing record_id" }
if (-not $first.timestamp) { throw "history entry missing timestamp" }

Write-Host "MVP 1A API smoke OK" -ForegroundColor Green
exit 0
