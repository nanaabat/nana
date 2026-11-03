#Requires -Version 5.1
<#
.SYNOPSIS
  Quick HTTP probe for tryesi.com dependencies (no AWS credentials required).
#>
param(
  [int]$TimeoutSec = 15,
  [int]$Attempts = 3
)

$Targets = @(
  @{ Label = "Vercel site"; Url = "https://tryesi.com/" }
  @{ Label = "Login page"; Url = "https://tryesi.com/login" }
  @{ Label = "YC Doud preview"; Url = "https://tryesi.com/yc/doud" }
  @{ Label = "Doud Travel (discover)"; Url = "https://tryesi.com/explore/discover" }
  @{ Label = "Douding (explore)"; Url = "https://tryesi.com/explore" }
  @{ Label = "Vault anon preview"; Url = "https://vault.tryesi.com/" }
  @{ Label = "GoTrue health"; Url = "https://auth.tryesi.com/auth/v1/health" }
  @{ Label = "Core test"; Url = "https://ooo-esi-test.tryesi.com/health" }
  @{ Label = "Core main"; Url = "https://ooo-esi-main.tryesi.com/health" }
  @{ Label = "Dood setup API"; Url = "https://tryesi.com/api/rhino/setup/version" }
)

function Test-Url([string]$Url) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec $TimeoutSec -Uri $Url
    return @{ Ok = ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400); Code = $r.StatusCode; Detail = $r.Content.Substring(0, [Math]::Min(80, $r.Content.Length)) }
  } catch {
    $code = $null
    if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    return @{ Ok = $false; Code = $code; Detail = $_.Exception.Message }
  }
}

Write-Host "tryesi dependency probe (timeout ${TimeoutSec}s, up to $Attempts tries)`n"

foreach ($t in $Targets) {
  $last = $null
  for ($i = 1; $i -le $Attempts; $i++) {
    $last = Test-Url $t.Url
    if ($last.Ok) { break }
    if ($i -lt $Attempts) { Start-Sleep -Seconds 2 }
  }
  $mark = if ($last.Ok) { "OK" } else { "FAIL" }
  $code = if ($null -ne $last.Code) { $last.Code } else { "n/a" }
  Write-Host ("[{0}] {1} HTTP {2}" -f $mark, $t.Label, $code)
  if ($last.Detail) { Write-Host ("       {0}" -f ($last.Detail -replace "`r`n", " ")) }
}

Write-Host "`nIf GoTrue health fails: run recover-tryesi-ec2.ps1 (needs aws sts get-caller-identity)."
