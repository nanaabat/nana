# Align AWS Core auth secrets with GitHub + Vercel (esi-test and esi-main).
# Rotates OOO_CORE_AUTH_SECRET on both EC2 Cores, updates GH secrets, triggers deploy/sync workflows.
# Usage: powershell -ExecutionPolicy Bypass -File ooo/aws/rotate-core-auth-align-vercel.ps1

$ErrorActionPreference = "Stop"
$aws = "C:\Program Files\Amazon\AWSCLIV2\aws.exe"
$keyPath = Join-Path $env:TEMP "ooo-eic\id_rsa"
if (-not (Test-Path "$keyPath.pub")) {
  New-Item -ItemType Directory -Force -Path (Split-Path $keyPath) | Out-Null
  ssh-keygen -t rsa -b 2048 -f $keyPath -N '""' -q
}
$pub = (Get-Content "$keyPath.pub" -Raw).Trim()

function New-Secret {
  $b = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  ([Convert]::ToBase64String($b).TrimEnd("=").Replace("+", "-").Replace("/", "_"))
}
function Sha12([string]$s) {
  $h = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($s))
  ([BitConverter]::ToString($h).Replace("-", "").ToLower().Substring(0, 12))
}
function Mint-CoreToken([string]$secret, [string]$subject) {
  # Must use UTC unix seconds. Windows PowerShell Get-Date -UFormat %s is timezone-skewed and mints expired tokens.
  $exp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 3600
  $msg = "v1.$exp.$subject"
  $hmac = New-Object Security.Cryptography.HMACSHA256
  $hmac.Key = [Text.Encoding]::UTF8.GetBytes($secret)
  $sig = [Convert]::ToBase64String($hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes($msg))).TrimEnd("=").Replace("+", "-").Replace("/", "_")
  return "$msg.$sig"
}
function Probe([string]$url, [string]$secret) {
  $tok = Mint-CoreToken $secret "probe-user"
  (& curl.exe -sS -o NUL -w "%{http_code}" -H "Authorization: Bearer $tok" "$url/v1/projects/proj_probe_auth_check")
}
function Set-Secret([string]$iid, [string]$az, [string]$ip, [string]$secret) {
  & $aws ec2-instance-connect send-ssh-public-key --region us-east-2 --instance-id $iid --availability-zone $az --instance-os-user ec2-user --ssh-public-key $pub | Out-Null
  $envBody = "OOO_DATA_DIR=/data`nOOO_HA_PROFILE=durable_single`nOOO_REQUIRE_DISK_WRITABLE=1`nOOO_CORE_AUTH_SECRET=$secret`n"
  $envFile = Join-Path $env:TEMP ("ooo-core-" + $iid + ".env")
  [IO.File]::WriteAllText($envFile, $envBody, [Text.UTF8Encoding]::new($false))
  scp -i $keyPath -o StrictHostKeyChecking=no $envFile "ec2-user@${ip}:/tmp/ooo-core.env" | Out-Null
  $apply = @(
    "set -euo pipefail"
    "sudo mv /tmp/ooo-core.env /root/ooo-core.env"
    "sudo chmod 600 /root/ooo-core.env"
    "IMG=`$(sudo docker inspect -f '{{.Config.Image}}' ooo-core)"
    "sudo docker rm -f ooo-core"
    "sudo docker run -d --name ooo-core --restart unless-stopped -p 127.0.0.1:8080:8080 -v /data:/data --env-file /root/ooo-core.env `"`$IMG`""
    "sleep 1"
    "sudo docker exec ooo-core printenv OOO_CORE_AUTH_SECRET >/dev/null"
    "echo OK"
  ) -join "`n"
  $sh = Join-Path $env:TEMP ("ooo-apply-" + $iid + ".sh")
  [IO.File]::WriteAllText($sh, ($apply + "`n"), [Text.UTF8Encoding]::new($false))
  scp -i $keyPath -o StrictHostKeyChecking=no $sh "ec2-user@${ip}:/tmp/ooo-apply.sh" | Out-Null
  ssh -i $keyPath -o StrictHostKeyChecking=no -o BatchMode=yes "ec2-user@$ip" "bash /tmp/ooo-apply.sh"
}

$testSecret = New-Secret
$mainSecret = New-Secret
$mainAz = (& $aws ec2 describe-instances --region us-east-2 --instance-ids i-0f57c4793fd829a0b --query "Reservations[0].Instances[0].Placement.AvailabilityZone" --output text).Trim()

Write-Host "Setting AWS test..."
Set-Secret "i-07d891552d2367c67" "us-east-2b" "3.139.94.116" $testSecret
Write-Host "Setting AWS main..."
Set-Secret "i-0f57c4793fd829a0b" $mainAz "3.143.9.95" $mainSecret
Start-Sleep -Seconds 3
$tp = Probe "https://ooo-esi-test.tryesi.com" $testSecret
$mp = Probe "https://ooo-esi-main.tryesi.com" $mainSecret
Write-Host "probe test=$tp main=$mp (want 404 not 401)"
if ($tp -eq "401" -or $mp -eq "401") { throw "AWS Core still rejecting minted tokens" }

$testSecret | gh secret set ESI_TEST_OOO_CORE_AUTH_SECRET
$mainSecret | gh secret set ESI_MAIN_OOO_CORE_AUTH_SECRET
"https://ooo-esi-test.tryesi.com" | gh secret set ESI_TEST_OOO_CORE_URL
"https://ooo-esi-main.tryesi.com" | gh secret set ESI_MAIN_OOO_CORE_URL
[IO.File]::WriteAllText(
  (Join-Path $PSScriptRoot ".auth-secrets.local.ps1"),
  "# gitignored`r`n`$env:OOO_TEST_AUTH_SECRET = `"$testSecret`"`r`n`$env:OOO_MAIN_AUTH_SECRET = `"$mainSecret`"`r`n"
)

Write-Host "Triggering Vercel sync workflows..."
gh workflow run "Esi web deploy (staging → esi-test)" --ref staging
gh workflow run "Sync Issue Care env to esi-main"
gh workflow run "Esi web deploy (main → esi-main)" --ref main
Write-Host ("DONE sha test=" + (Sha12 $testSecret) + " main=" + (Sha12 $mainSecret))
Write-Host "After Actions finish: parent chat can OooVaults / OooConnect."
