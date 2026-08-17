#Requires -Version 5.1
<#
.SYNOPSIS
  One-time AWS account bootstrap for OOO Core in us-east-2.
.DESCRIPTION
  Creates ECR repos (ooo-esi-test, ooo-esi-main), security group, IAM role + instance profile.
#>
param(
  [string]$Region = "us-east-2",
  [string]$SgName = "ooo-core-sg",
  [string]$RoleName = "ooo-core-ec2",
  [string]$VpcId = ""
)

$ErrorActionPreference = "Stop"

function AwsJson([string[]]$AwsArgs) {
  # aws writes progress to stderr; do not treat that as a terminating error
  $prev = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $out = & aws @AwsArgs --output json 2>&1
  $code = $LASTEXITCODE
  $ErrorActionPreference = $prev
  $text = ($out | Out-String)
  if ($code -ne 0) { throw "aws $($AwsArgs -join ' ') failed:`n$text" }
  return $text | ConvertFrom-Json
}

function AwsOk([string[]]$AwsArgs) {
  $prev = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $null = & aws @AwsArgs --output json 2>&1
  $code = $LASTEXITCODE
  $ErrorActionPreference = $prev
  return ($code -eq 0)
}

Write-Host "Region: $Region"

# Caller identity
$ident = AwsJson @("sts", "get-caller-identity", "--region", $Region)
$account = $ident.Account
Write-Host "Account: $account"

foreach ($repo in @("ooo-esi-test", "ooo-esi-main")) {
  if (-not (AwsOk @("ecr", "describe-repositories", "--repository-names", $repo, "--region", $Region))) {
    Write-Host "Creating ECR repo $repo"
    AwsJson @("ecr", "create-repository", "--repository-name", $repo, "--region", $Region, "--image-scanning-configuration", "scanOnPush=true") | Out-Null
  } else {
    Write-Host "ECR repo exists: $repo"
  }
}

if (-not $VpcId) {
  $vpcs = AwsJson @("ec2", "describe-vpcs", "--region", $Region, "--filters", "Name=isDefault,Values=true")
  $VpcId = $vpcs.Vpcs[0].VpcId
  if (-not $VpcId) { throw "No default VPC in $Region. Pass -VpcId." }
}
Write-Host "VPC: $VpcId"

$sg = $null
$prev = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$sgLookup = & aws ec2 describe-security-groups --region $Region --filters "Name=group-name,Values=$SgName" "Name=vpc-id,Values=$VpcId" --output json 2>&1
$sgCode = $LASTEXITCODE
$ErrorActionPreference = $prev
if ($sgCode -eq 0) {
  $parsed = ($sgLookup | Out-String) | ConvertFrom-Json
  if ($parsed.SecurityGroups.Count -gt 0) { $sg = $parsed.SecurityGroups[0] }
}

if (-not $sg) {
  Write-Host "Creating security group $SgName"
  $created = AwsJson @(
    "ec2", "create-security-group",
    "--group-name", $SgName,
    "--description", "OOO Core HTTP/HTTPS/SSH",
    "--vpc-id", $VpcId,
    "--region", $Region
  )
  $sgId = $created.GroupId
  foreach ($port in @(80, 443, 22)) {
    AwsJson @(
      "ec2", "authorize-security-group-ingress",
      "--group-id", $sgId,
      "--protocol", "tcp",
      "--port", "$port",
      "--cidr", "0.0.0.0/0",
      "--region", $Region
    ) | Out-Null
  }
  Write-Host "Security group: $sgId (tighten SSH CIDR when you can)"
} else {
  Write-Host "Security group exists: $($sg.GroupId)"
  $sgId = $sg.GroupId
}

$trust = @'
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "ec2.amazonaws.com" },
    "Action": "sts:AssumeRole"
  }]
}
'@
$trustPath = Join-Path $env:TEMP "ooo-core-trust.json"
Set-Content -Path $trustPath -Value $trust -Encoding ascii

if (-not (AwsOk @("iam", "get-role", "--role-name", $RoleName))) {
  Write-Host "Creating IAM role $RoleName"
  AwsJson @("iam", "create-role", "--role-name", $RoleName, "--assume-role-policy-document", "file://$trustPath") | Out-Null
  AwsJson @("iam", "attach-role-policy", "--role-name", $RoleName, "--policy-arn", "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly") | Out-Null
  AwsJson @("iam", "attach-role-policy", "--role-name", $RoleName, "--policy-arn", "arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy") | Out-Null
  AwsJson @("iam", "attach-role-policy", "--role-name", $RoleName, "--policy-arn", "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore") | Out-Null
  AwsJson @("iam", "create-instance-profile", "--instance-profile-name", $RoleName) | Out-Null
  AwsJson @("iam", "add-role-to-instance-profile", "--instance-profile-name", $RoleName, "--role-name", $RoleName) | Out-Null
  Start-Sleep -Seconds 8
} else {
  Write-Host "IAM role exists: $RoleName"
}

$out = [ordered]@{
  account_id     = $account
  region         = $Region
  ecr_test       = "$account.dkr.ecr.$Region.amazonaws.com/ooo-esi-test"
  ecr_main       = "$account.dkr.ecr.$Region.amazonaws.com/ooo-esi-main"
  security_group = $sgId
  instance_profile = $RoleName
}
$outPath = Join-Path $PSScriptRoot "bootstrap-out.json"
$out | ConvertTo-Json | Set-Content -Path $outPath -Encoding utf8
Write-Host ""
Write-Host "Wrote $outPath"
$out | ConvertTo-Json
Write-Host ""
Write-Host "Next: build/push image, then .\launch-core.ps1 -Tier test -AuthSecret <secret> -Hostname ooo-test.tryesi.com"
