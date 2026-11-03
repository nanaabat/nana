#Requires -Version 5.1
<#
.SYNOPSIS
  Start stopped ESI AWS boxes and verify tryesi.com dependencies (us-east-2).

.DESCRIPTION
  Production depends on three EC2 instances:
    - esi-supabase-test  i-09370716d37d97e1f  auth.tryesi.com + Postgres
    - ooo-esi-test       i-07d891552d2367c67  ooo-esi-test.tryesi.com
    - ooo-esi-main       i-0f57c4793fd829a0b  ooo-esi-main.tryesi.com (prod Core)

  Requires working AWS CLI credentials (aws sts get-caller-identity).
#>
param(
  [string]$Region = "us-east-2",
  [switch]$SkipSsmRestart,
  [switch]$SkipHealthWait
)

$ErrorActionPreference = "Stop"

$Instances = @(
  @{ Id = "i-09370716d37d97e1f"; Label = "esi-supabase (auth + DB)"; Health = "https://auth.tryesi.com/auth/v1/health" }
  @{ Id = "i-07d891552d2367c67"; Label = "ooo-esi-test Core"; Health = "https://ooo-esi-test.tryesi.com/health" }
  @{ Id = "i-0f57c4793fd829a0b"; Label = "ooo-esi-main Core"; Health = "https://ooo-esi-main.tryesi.com/health" }
)

function Require-Aws {
  $ident = aws sts get-caller-identity --region $Region --output json 2>&1
  if ($LASTEXITCODE -ne 0) {
    throw @"
AWS CLI is not authenticated ($ident).
Fix local creds (~/.aws/credentials) or run: aws configure
Then re-run: .\ooo\aws\recover-tryesi-ec2.ps1
"@
  }
  Write-Host "AWS identity:" ($ident | ConvertFrom-Json | Format-List | Out-String)
}

function Get-InstanceState([string]$Id) {
  aws ec2 describe-instances --region $Region --instance-ids $Id `
    --query "Reservations[0].Instances[0].State.Name" --output text
}

function Wait-Running([string]$Id, [string]$Label) {
  Write-Host "Waiting for $Label ($Id) to reach running..."
  aws ec2 wait instance-running --region $Region --instance-ids $Id
  $state = Get-InstanceState $Id
  if ($state -ne "running") { throw "$Label stuck in state $state" }
}

function Start-IfNeeded([string]$Id, [string]$Label) {
  $state = Get-InstanceState $Id
  Write-Host "$Label : $state"
  if ($state -eq "stopped") {
    aws ec2 start-instances --region $Region --instance-ids $Id --output json | Out-Null
    Wait-Running $Id $Label
  } elseif ($state -ne "running") {
    throw "$Label is $state (not stopped/running). Fix in EC2 console."
  }
}

function Invoke-Ssm([string]$Id, [string[]]$Commands, [string]$Comment) {
  $paramJson = @{ commands = $Commands } | ConvertTo-Json -Compress
  $paramFile = Join-Path $env:TEMP "esi-ssm-$(New-Guid).json"
  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($paramFile, $paramJson, $utf8NoBom)
  $cmdId = aws ssm send-command --region $Region `
    --instance-ids $Id `
    --document-name "AWS-RunShellScript" `
    --comment $Comment `
    --parameters "file://$paramFile" `
    --query "Command.CommandId" --output text
  Remove-Item $paramFile -Force -ErrorAction SilentlyContinue
  Write-Host "SSM $cmdId on $Id ..."
  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Seconds 6
    $status = aws ssm get-command-invocation --region $Region `
      --command-id $cmdId --instance-id $Id --query "Status" --output text 2>$null
    Write-Host "  status=$status"
    if ($status -eq "Success") {
      aws ssm get-command-invocation --region $Region --command-id $cmdId --instance-id $Id `
        --query "StandardOutputContent" --output text
      return
    }
    if ($status -in @("Failed", "Cancelled", "TimedOut")) {
      aws ssm get-command-invocation --region $Region --command-id $cmdId --instance-id $Id `
        --query "StandardErrorContent" --output text
      throw "SSM failed on $Id"
    }
  }
  throw "SSM timed out on $Id"
}

function Wait-HttpOk([string]$Url, [int]$Attempts = 20) {
  for ($i = 1; $i -le $Attempts; $i++) {
    try {
      $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 15 -Uri $Url
      if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400) {
        Write-Host "OK $Url ($($r.StatusCode))"
        return
      }
    } catch {
      Write-Host "  [$i/$Attempts] $Url not ready: $($_.Exception.Message)"
    }
    Start-Sleep -Seconds 10
  }
  throw "Health never recovered: $Url"
}

Require-Aws

foreach ($inst in $Instances) {
  Start-IfNeeded $inst.Id $inst.Label
}

if (-not $SkipSsmRestart) {
  Invoke-Ssm "i-09370716d37d97e1f" @(
    "set -uo pipefail",
    "cd /opt/esi-supabase",
    "sudo docker compose ps || true",
    "if ! sudo docker compose up -d 2>&1; then",
    "  echo compose up failed, starting existing esi-supabase containers",
    "  sudo docker ps -aq --filter name=esi-supabase | xargs -r sudo docker start || true",
    "fi",
    "sudo docker ps --filter name=esi-supabase --format 'table {{.Names}}\t{{.Status}}'"
  ) "Recover esi-supabase compose"

  $pullScript = Join-Path $PSScriptRoot "..\..\.github\scripts\ooo-aws-ec2-pull-restart.sh"
  if (-not (Test-Path $pullScript)) {
    $pullScript = Join-Path $PSScriptRoot "..\..\..\.github\scripts\ooo-aws-ec2-pull-restart.sh"
  }
  if (Test-Path $pullScript) {
    foreach ($tier in @(
      @{ Id = "i-07d891552d2367c67"; Repo = "ooo-esi-test" }
      @{ Id = "i-0f57c4793fd829a0b"; Repo = "ooo-esi-main" }
    )) {
      $account = (aws sts get-caller-identity --query Account --output text).Trim()
      $image = "$account.dkr.ecr.$Region.amazonaws.com/$($tier.Repo):latest"
      $body = (Get-Content $pullScript -Raw) -replace "`r`n", "`n" -replace "`r", ""
      $cmds = @(
        "export AWS_REGION=$Region",
        "export ECR_IMAGE=$image",
        $body
      )
      try {
        Invoke-Ssm $tier.Id $cmds "Recover $($tier.Repo) container"
      } catch {
        Write-Warning "Core SSM failed on $($tier.Id): $($_.Exception.Message). Try manual docker start on the instance."
      }
    }
  } else {
    Write-Warning "Missing .github/scripts/ooo-aws-ec2-pull-restart.sh - skip Core docker pull/restart."
  }
}

if (-not $SkipHealthWait) {
  foreach ($inst in $Instances) {
    Wait-HttpOk $inst.Health
  }
  try {
    $v = Invoke-RestMethod -TimeoutSec 20 -Uri "https://tryesi.com/api/rhino/setup/version"
    Write-Host "tryesi.com API version:" ($v | ConvertTo-Json -Compress)
  } catch {
    Write-Warning "tryesi.com version endpoint: $($_.Exception.Message)"
  }
}

Write-Host ""
Write-Host 'Recovery pass complete. If GitHub deploys still fail, fix IAM OIDC trust for AWS_ROLE_TO_ASSUME (role ooo-core-gha-deploy).'
