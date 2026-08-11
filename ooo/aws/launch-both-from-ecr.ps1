#Requires -Version 5.1
<#
.SYNOPSIS
  Relaunch test+main from ECR image (fast path after a successful on-box build).
#>
param(
  [string]$Region = "us-east-2",
  [string]$InstanceType = "t3.small",
  [int]$DataGb = 8,
  [string]$TestHostname = "ooo-esi-test.tryesi.com",
  [string]$MainHostname = "ooo-esi-main.tryesi.com",
  [string]$KeyName = ""
)

$ErrorActionPreference = "Stop"
$bootPath = Join-Path $PSScriptRoot "bootstrap-out.json"
$secretsPath = Join-Path $PSScriptRoot ".auth-secrets.local.ps1"
if (-not (Test-Path $bootPath)) { throw "Run bootstrap-account.ps1 first." }
if (-not (Test-Path $secretsPath)) { throw "Missing .auth-secrets.local.ps1" }
. $secretsPath
if (-not $env:OOO_TEST_AUTH_SECRET) { throw "OOO_TEST_AUTH_SECRET missing" }
if (-not $env:OOO_MAIN_AUTH_SECRET) { throw "OOO_MAIN_AUTH_SECRET missing" }

$boot = Get-Content $bootPath -Raw | ConvertFrom-Json
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

function Write-UnixFile([string]$Path, [string]$Content) {
  # Literal .Replace only. PowerShell -replace expands $ in secrets.
  $lf = $Content.Replace("`r`n", "`n").Replace("`r", "`n")
  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($Path, $lf, $utf8NoBom)
}

function Launch-Tier {
  param([string]$Tier, [string]$Hostname, [string]$AuthSecret, [string]$EcrImage)

  $ud = Get-Content (Join-Path $PSScriptRoot "user-data-pull.sh") -Raw
  $secretB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($AuthSecret))
  $ud = $ud.Replace("__ECR_IMAGE__", $EcrImage)
  $ud = $ud.Replace("__AWS_REGION__", $Region)
  $ud = $ud.Replace("__CORE_HOSTNAME__", $Hostname)
  $ud = $ud.Replace("__OOO_CORE_AUTH_SECRET_B64__", $secretB64)

  $udFile = Join-Path $env:TEMP "ooo-core-pull-ud-$Tier.sh"
  Write-UnixFile -Path $udFile -Content $ud

  $ami = & aws ssm get-parameters `
    --names /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 `
    --region $Region `
    --query "Parameters[0].Value" `
    --output text

  $bd = @(
    @{ DeviceName = "/dev/xvda"; Ebs = @{ VolumeSize = 30; VolumeType = "gp3"; DeleteOnTermination = $true } },
    @{ DeviceName = "/dev/xvdf"; Ebs = @{ VolumeSize = $DataGb; VolumeType = "gp3"; DeleteOnTermination = $false } }
  )
  $bdPath = Join-Path $env:TEMP "ooo-core-bd-pull-$Tier.json"
  ($bd | ConvertTo-Json -Depth 5) | Set-Content -Path $bdPath -Encoding ascii

  $name = "ooo-esi-$Tier"
  $tagSpec = "ResourceType=instance,Tags=[{Key=Name,Value=$name},{Key=ooo-tier,Value=$Tier},{Key=ooo-build,Value=ecr-pull}]"

  $runArgs = @(
    "ec2", "run-instances",
    "--region", $Region,
    "--image-id", $ami,
    "--instance-type", $InstanceType,
    "--security-group-ids", $boot.security_group,
    "--iam-instance-profile", "Name=$($boot.instance_profile)",
    "--block-device-mappings", "file://$bdPath",
    "--user-data", "file://$udFile",
    "--tag-specifications", $tagSpec,
    "--count", "1",
    "--output", "json"
  )
  if ($KeyName) { $runArgs += @("--key-name", $KeyName) }

  Write-Host "Launching $name from $EcrImage"
  $raw = & aws @runArgs
  if ($LASTEXITCODE -ne 0) { throw "run-instances $Tier failed: $raw" }
  $id = ($raw | ConvertFrom-Json).Instances[0].InstanceId
  & aws ec2 wait instance-running --region $Region --instance-ids $id
  $desc = & aws ec2 describe-instances --region $Region --instance-ids $id --output json | ConvertFrom-Json
  $ip = $desc.Reservations[0].Instances[0].PublicIpAddress
  [pscustomobject]@{ Tier = $Tier; InstanceId = $id; PublicIp = $ip; Hostname = $Hostname }
}

$testImage = "$($boot.ecr_test):latest"
$mainImage = "$($boot.ecr_main):latest"
$ErrorActionPreference = "Continue"
$null = & aws ecr describe-images --repository-name ooo-esi-main --region $Region --image-ids imageTag=latest 2>&1
if ($LASTEXITCODE -ne 0) {
  Write-Host "ooo-esi-main:latest missing - using test image for main"
  $ErrorActionPreference = "Stop"
  $mainImage = $testImage
} else {
  $ErrorActionPreference = "Stop"
}

$test = Launch-Tier -Tier "test" -Hostname $TestHostname -AuthSecret $env:OOO_TEST_AUTH_SECRET -EcrImage $testImage
$main = Launch-Tier -Tier "main" -Hostname $MainHostname -AuthSecret $env:OOO_MAIN_AUTH_SECRET -EcrImage $mainImage

$out = @($test, $main)
$outPath = Join-Path $PSScriptRoot "launch-out.json"
$out | ConvertTo-Json | Set-Content $outPath -Encoding utf8
$out | Format-Table -AutoSize
Write-Host ""
Write-Host "Update DNS A records to:"
Write-Host ("  {0} -> {1}" -f $test.Hostname, $test.PublicIp)
Write-Host ("  {0} -> {1}" -f $main.Hostname, $main.PublicIp)
Write-Host "Pull boot about 3-8 min, then check /health"
