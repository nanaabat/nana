#Requires -Version 5.1
<#
.SYNOPSIS
  Launch a durable_single OOO Core EC2 in us-east-2.
#>
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("test", "main")]
  [string]$Tier,

  [Parameter(Mandatory = $true)]
  [string]$AuthSecret,

  [Parameter(Mandatory = $true)]
  [string]$Hostname,

  [string]$Region = "us-east-2",
  [string]$InstanceType = "t3.small",
  [string]$KeyName = "",
  [int]$DataGb = 8
)

$ErrorActionPreference = "Stop"
$bootPath = Join-Path $PSScriptRoot "bootstrap-out.json"
if (-not (Test-Path $bootPath)) {
  throw "Run bootstrap-account.ps1 first (missing bootstrap-out.json)."
}
$boot = Get-Content $bootPath -Raw | ConvertFrom-Json

$repo = if ($Tier -eq "main") { "ooo-esi-main" } else { "ooo-esi-test" }
$ecrImage = if ($Tier -eq "main") { "$($boot.ecr_main):latest" } else { "$($boot.ecr_test):latest" }
$name = "ooo-esi-$Tier"

$userDataPath = Join-Path $PSScriptRoot "user-data.sh"
$userData = Get-Content $userDataPath -Raw
$userData = $userData.Replace("__ECR_IMAGE__", $ecrImage)
$userData = $userData.Replace("__OOO_CORE_AUTH_SECRET__", $AuthSecret)
$userData = $userData.Replace("__CORE_HOSTNAME__", $Hostname)
$userData = $userData.Replace("__AWS_REGION__", $Region)

$udFile = Join-Path $env:TEMP "ooo-core-userdata-$Tier.sh"
# AWS expects base64 of the raw script; CLI --user-data file:// handles encoding if we pass the file
Set-Content -Path $udFile -Value $userData -Encoding ascii -NoNewline

# Latest Amazon Linux 2023 AMI
$ami = & aws ssm get-parameters `
  --names /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 `
  --region $Region `
  --query "Parameters[0].Value" `
  --output text
if ($LASTEXITCODE -ne 0 -or -not $ami) { throw "Could not resolve AL2023 AMI" }

$sgId = $boot.security_group
$profile = $boot.instance_profile

$bd = @(
  @{ DeviceName = "/dev/xvda"; Ebs = @{ VolumeSize = 20; VolumeType = "gp3"; DeleteOnTermination = $true } },
  @{ DeviceName = "/dev/xvdf"; Ebs = @{ VolumeSize = $DataGb; VolumeType = "gp3"; DeleteOnTermination = $false } }
)
$bdPath = Join-Path $env:TEMP "ooo-core-bd-$Tier.json"
$bd | ConvertTo-Json -Depth 5 | Set-Content -Path $bdPath -Encoding ascii

$tagSpec = "ResourceType=instance,Tags=[{Key=Name,Value=$name},{Key=ooo-tier,Value=$Tier}]"

$runArgs = @(
  "ec2", "run-instances",
  "--region", $Region,
  "--image-id", $ami,
  "--instance-type", $InstanceType,
  "--security-group-ids", $sgId,
  "--iam-instance-profile", "Name=$profile",
  "--block-device-mappings", "file://$bdPath",
  "--user-data", "file://$udFile",
  "--tag-specifications", $tagSpec,
  "--count", "1",
  "--output", "json"
)

if ($KeyName) {
  $runArgs += @("--key-name", $KeyName)
}

Write-Host "Launching $name ($InstanceType) image=$ecrImage hostname=$Hostname"
$raw = & aws @runArgs
if ($LASTEXITCODE -ne 0) { throw "run-instances failed: $raw" }
$inst = ($raw | ConvertFrom-Json).Instances[0]
$id = $inst.InstanceId
Write-Host "InstanceId: $id"

& aws ec2 wait instance-running --region $Region --instance-ids $id
$desc = & aws ec2 describe-instances --region $Region --instance-ids $id --output json | ConvertFrom-Json
$ip = $desc.Reservations[0].Instances[0].PublicIpAddress

Write-Host ""
Write-Host "Public IP: $ip"
Write-Host "Create DNS A record: $Hostname -> $ip"
Write-Host "Wait ~3-5 min for cloud-init + TLS, then:"
Write-Host "  curl -sS https://$Hostname/health"
Write-Host ""
Write-Host "NOTE: Push the ECR image before or right after launch, or docker pull will fail until the image exists."
