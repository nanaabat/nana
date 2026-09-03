# Pack Echo Illustrator CEP extension for Esi bundle
param(
  [string]$OutDir = "..\..\..\..\new\esi\data\illustrator-beta"
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Split-Path -Parent $here
$stage = Join-Path $env:TEMP ("echo-cep-pack-" + [guid]::NewGuid().ToString("n"))
$bundle = Join-Path $stage "com.esi.echo.illustrator"

New-Item -ItemType Directory -Force -Path $bundle | Out-Null
Copy-Item -Recurse -Force (Join-Path $src "CSXS") (Join-Path $bundle "CSXS")
Copy-Item -Recurse -Force (Join-Path $src "client") (Join-Path $bundle "client")
Copy-Item -Recurse -Force (Join-Path $src "host") (Join-Path $bundle "host")
$sharedLease = Join-Path $src "..\..\shared\echo-device-lease.js"
if (Test-Path $sharedLease) {
  $jsDir = Join-Path $bundle "client\js"
  New-Item -ItemType Directory -Force -Path $jsDir | Out-Null
  Copy-Item -Force $sharedLease (Join-Path $jsDir "echo-device-lease.js")
}

$outRoot = Resolve-Path (Join-Path $src $OutDir) -ErrorAction SilentlyContinue
if (-not $outRoot) {
  $outRoot = Join-Path $src $OutDir
  New-Item -ItemType Directory -Force -Path $outRoot | Out-Null
}
$zip = Join-Path $outRoot "echo-illustrator-cep.zip"
if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path $bundle -DestinationPath $zip -Force

Remove-Item -Recurse -Force $stage
Write-Host "Packed $zip"
