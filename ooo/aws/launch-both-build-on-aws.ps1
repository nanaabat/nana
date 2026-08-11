#Requires -Version 5.1
<#
.SYNOPSIS
  Upload ooo/ Docker context to S3 and launch test+main EC2 builders (no local Docker).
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
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
# PSScriptRoot = ooo/aws → parent ooo → parent repo root
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$oooDir = Join-Path $repoRoot "ooo"
$bootPath = Join-Path $PSScriptRoot "bootstrap-out.json"
$secretsPath = Join-Path $PSScriptRoot ".auth-secrets.local.ps1"

if (-not (Test-Path $bootPath)) { throw "Run bootstrap-account.ps1 first." }
if (-not (Test-Path $secretsPath)) { throw "Missing .auth-secrets.local.ps1" }

. $secretsPath
if (-not $env:OOO_TEST_AUTH_SECRET) { throw "OOO_TEST_AUTH_SECRET not set after sourcing secrets file" }
if (-not $env:OOO_MAIN_AUTH_SECRET) { throw "OOO_MAIN_AUTH_SECRET not set after sourcing secrets file" }

$boot = Get-Content $bootPath -Raw | ConvertFrom-Json
$account = $boot.account_id
$bucket = "ooo-core-build-$account-$Region".ToLower() -replace '[^a-z0-9-]', ''

$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

Write-Host "Ensuring S3 bucket s3://$bucket"
$prev = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$null = & aws s3api head-bucket --bucket $bucket --region $Region 2>&1
$headCode = $LASTEXITCODE
$ErrorActionPreference = $prev
if ($headCode -ne 0) {
  & aws s3api create-bucket --bucket $bucket --region $Region --create-bucket-configuration LocationConstraint=$Region | Out-Null
}

$tarPath = Join-Path $env:TEMP "ooo-core-src.tgz"
Write-Host "Packing ooo Docker context → $tarPath"
if (Test-Path $tarPath) { Remove-Item $tarPath -Force }
# Dockerfile context is ooo/ (Dockerfile at root of archive)
Push-Location $oooDir
try {
  tar -czf $tarPath --exclude=target --exclude=connectors --exclude=.git Dockerfile Cargo.toml Cargo.lock crates rust-toolchain.toml .dockerignore 2>$null
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $tarPath)) {
    # fallback: Compress-Archive then gzip not ideal; use tar.exe
    & tar.exe -czf $tarPath Dockerfile Cargo.toml Cargo.lock crates rust-toolchain.toml .dockerignore
  }
} finally {
  Pop-Location
}
if (-not (Test-Path $tarPath)) { throw "Failed to create source tarball" }

$s3Key = "ooo-core-src.tgz"
$s3Uri = "s3://$bucket/$s3Key"
Write-Host "Uploading $s3Uri"
& aws s3 cp $tarPath $s3Uri --region $Region | Out-Null

# Attach S3 read to instance role (idempotent)
$policyDoc = @"
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:ListBucket"],
    "Resource": ["arn:aws:s3:::$bucket", "arn:aws:s3:::$bucket/*"]
  }]
}
"@
$polPath = Join-Path $env:TEMP "ooo-core-s3-read.json"
Set-Content -Path $polPath -Value $policyDoc -Encoding ascii
& aws iam put-role-policy --role-name $boot.instance_profile --policy-name ooo-core-s3-read --policy-document "file://$polPath" | Out-Null

# Also need ecr push for builders
$ecrPol = @"
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": [
      "ecr:GetAuthorizationToken",
      "ecr:BatchCheckLayerAvailability",
      "ecr:GetDownloadUrlForLayer",
      "ecr:BatchGetImage",
      "ecr:PutImage",
      "ecr:InitiateLayerUpload",
      "ecr:UploadLayerPart",
      "ecr:CompleteLayerUpload"
    ],
    "Resource": "*"
  }]
}
"@
$ecrPolPath = Join-Path $env:TEMP "ooo-core-ecr-push.json"
Set-Content -Path $ecrPolPath -Value $ecrPol -Encoding ascii
& aws iam put-role-policy --role-name $boot.instance_profile --policy-name ooo-core-ecr-push --policy-document "file://$ecrPolPath" | Out-Null
Start-Sleep -Seconds 5

function Launch-Tier {
  param([string]$Tier, [string]$Hostname, [string]$AuthSecret, [string]$EcrImage)

  $ud = Get-Content (Join-Path $PSScriptRoot "user-data-build.sh") -Raw
  $ud = $ud.Replace("__S3_SOURCE_TAR__", $s3Uri)
  $ud = $ud.Replace("__AWS_REGION__", $Region)
  $ud = $ud.Replace("__ECR_IMAGE__", $EcrImage)
  $ud = $ud.Replace("__OOO_CORE_AUTH_SECRET__", $AuthSecret)
  $ud = $ud.Replace("__CORE_HOSTNAME__", $Hostname)
  $udFile = Join-Path $env:TEMP "ooo-core-build-ud-$Tier.sh"
  # Unix LF only. Use .Replace (literal) — PowerShell -replace expands $ in secrets.
  $udLf = $ud.Replace("`r`n", "`n").Replace("`r", "`n")
  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($udFile, $udLf, $utf8NoBom)

  $ami = & aws ssm get-parameters `
    --names /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 `
    --region $Region `
    --query "Parameters[0].Value" `
    --output text

  $bd = @(
    @{ DeviceName = "/dev/xvda"; Ebs = @{ VolumeSize = 40; VolumeType = "gp3"; DeleteOnTermination = $true } },
    @{ DeviceName = "/dev/xvdf"; Ebs = @{ VolumeSize = $DataGb; VolumeType = "gp3"; DeleteOnTermination = $false } }
  )
  $bdPath = Join-Path $env:TEMP "ooo-core-bd-build-$Tier.json"
  ($bd | ConvertTo-Json -Depth 5) | Set-Content -Path $bdPath -Encoding ascii

  $name = "ooo-esi-$Tier"
  $tagSpec = "ResourceType=instance,Tags=[{Key=Name,Value=$name},{Key=ooo-tier,Value=$Tier},{Key=ooo-build,Value=onbox}]"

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

  Write-Host "Launching $name ($InstanceType) → $Hostname"
  $raw = & aws @runArgs
  if ($LASTEXITCODE -ne 0) { throw "run-instances $Tier failed: $raw" }
  $id = ($raw | ConvertFrom-Json).Instances[0].InstanceId
  & aws ec2 wait instance-running --region $Region --instance-ids $id
  $desc = & aws ec2 describe-instances --region $Region --instance-ids $id --output json | ConvertFrom-Json
  $ip = $desc.Reservations[0].Instances[0].PublicIpAddress
  [pscustomobject]@{ Tier = $Tier; InstanceId = $id; PublicIp = $ip; Hostname = $Hostname }
}

$test = Launch-Tier -Tier "test" -Hostname $TestHostname -AuthSecret $env:OOO_TEST_AUTH_SECRET -EcrImage "$($boot.ecr_test):latest"
$main = Launch-Tier -Tier "main" -Hostname $MainHostname -AuthSecret $env:OOO_MAIN_AUTH_SECRET -EcrImage "$($boot.ecr_main):latest"

$out = @($test, $main)
$outPath = Join-Path $PSScriptRoot "launch-out.json"
$out | ConvertTo-Json | Set-Content $outPath -Encoding utf8
Write-Host ""
Write-Host "Wrote $outPath"
$out | Format-Table -AutoSize
Write-Host ""
Write-Host "DNS A records (create now):"
Write-Host "  $($test.Hostname) → $($test.PublicIp)"
Write-Host "  $($main.Hostname) → $($main.PublicIp)"
Write-Host "First boot builds Rust in Docker (~15-40 min). Then:"
Write-Host "  curl -sS https://$($test.Hostname)/health"
Write-Host "  curl -sS https://$($main.Hostname)/health"
