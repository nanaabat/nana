# MVP 0 API demo — memory loop over HTTP (no Rhino required).
# Usage: .\scripts\demo-phase0-api.ps1

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$DataDir = Join-Path $env:TEMP "ooo-api-data"
$Port = 18080
$Base = "http://127.0.0.1:$Port"
$ProjectId = "proj_01JYPROJ0001"

Set-Location $Root

if (Test-Path $DataDir) { Remove-Item -Recurse -Force $DataDir }

Write-Host "OOO MVP 0 API Demo"
Write-Host "Data: $DataDir"
Write-Host "API:  $Base"
Write-Host ""

$serve = Start-Process -FilePath "cargo" -ArgumentList @(
    "run", "-q", "-p", "ooo-cli", "--",
    "serve", "--port", $Port, "--data-dir", $DataDir
) -PassThru -NoNewWindow -WorkingDirectory $Root

try {
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        try {
            Invoke-RestMethod -Uri "$Base/health" -Method Get | Out-Null
            $ready = $true
            break
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    if (-not $ready) { throw "API did not become ready" }

    Invoke-RestMethod -Uri "$Base/v1/projects" -Method Post -ContentType "application/json" `
        -Body (@{ name = "demo-phase0-api"; project_id = $ProjectId } | ConvertTo-Json) | Out-Null

    foreach ($file in @("bootstrap-record.json", "genesis-record.json", "record-minimal.json")) {
        $record = Get-Content (Join-Path $Root "examples\$file") -Raw -Encoding UTF8
        Invoke-RestMethod -Uri "$Base/v1/projects/$ProjectId/records" -Method Post `
            -ContentType "application/json" -Body $record | Out-Null
        Write-Host "submitted: $file"
    }

    $config = Invoke-RestMethod -Uri "$Base/v1/projects/$ProjectId/configuration?at=head"
    $tx = $config.configuration.entities[0].transform.matrix[12]
    Write-Host ""
    Write-Host "Configuration at head - wall X translation: $tx"
    if ($tx -ne 2.0) { throw "Expected transform X=2.0, got $tx" }

    $resolved = Invoke-RestMethod -Uri "$Base/v1/projects/$ProjectId/nodes/resolve" -Method Post `
        -ContentType "application/json" -Body '{"native_ref":"rhino:wall-north-42"}'
    Write-Host "Resolved node: $($resolved.node_id)"
    Write-Host ""
    Write-Host 'MVP 0 API loop OK: submit, configuration, resolve'
} finally {
    if (-not $serve.HasExited) {
        Stop-Process -Id $serve.Id -Force -ErrorAction SilentlyContinue
    }
}
