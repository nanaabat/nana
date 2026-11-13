/**
 * Dual Esi host profiles under ~/.esi/profiles/.
 * Keep esi-test and tryesi auths side by side; never wipe the other host on Setup.
 */

export const ECHO_PROFILES_DIR_RELATIVE = ".esi/profiles";
export const ECHO_KNOWN_PROFILE_IDS = ["esi-test", "tryesi"] as const;
export type EchoKnownProfileId = (typeof ECHO_KNOWN_PROFILE_IDS)[number];

/** Active session file still lives at ~/.esi/config.json (plus activeProfile). */
export const ECHO_ACTIVE_PROFILE_KEY = "activeProfile" as const;

/**
 * Map an Esi web app URL to a stable profile id.
 * Unknown hosts become a sanitized hostname slug (still do not wipe known profiles).
 */
export function resolveEchoProfileId(appUrl: string | null | undefined): string {
  const raw = String(appUrl ?? "").trim();
  if (!raw) return "unknown";
  let host = raw.toLowerCase();
  try {
    host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname.toLowerCase();
  } catch {
    host = raw.replace(/^https?:\/\//, "").split("/")[0] ?? raw;
  }

  if (
    host === "esi-test.vercel.app" ||
    host.startsWith("esi-test") ||
    host.startsWith("m7k9n2")
  ) {
    return "esi-test";
  }
  if (
    host === "esixvv.com" ||
    host === "www.esixvv.com" ||
    host === "tryesi.com" ||
    host === "www.tryesi.com" ||
    host.startsWith("p4x2q8") ||
    host.includes("tryesi")
  ) {
    return "tryesi";
  }

  return host
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "unknown";
}

export function echoProfileDisplayLabel(profileId: string): string {
  if (profileId === "esi-test") return "esi-test";
  if (profileId === "tryesi") return "tryesi";
  return profileId;
}

/**
 * PowerShell fragment: write profiles/{id}.json + active config.json without deleting siblings.
 * Also per-host refresh lock + Ensure-EchoHostSession (prefer disk, then refresh).
 * Expects $esiDir, $AppUrl, $Token, optional $RefreshToken.
 */
export function buildEchoProfilePersistPsFragment(): string {
  return `
function Resolve-EchoProfileId([string]$Url) {
  $hostName = $Url
  try {
    $u = [Uri]$Url
    if ($u.Host) { $hostName = $u.Host }
  } catch {}
  $h = ([string]$hostName).ToLowerInvariant()
  if ($h -eq 'esi-test.vercel.app' -or $h.StartsWith('esi-test') -or $h.StartsWith('m7k9n2')) { return 'esi-test' }
  if ($h -eq 'esixvv.com' -or $h -eq 'www.esixvv.com' -or $h -eq 'tryesi.com' -or $h -eq 'www.tryesi.com' -or $h.StartsWith('p4x2q8') -or $h.Contains('tryesi')) { return 'tryesi' }
  $slug = ($h -replace '[^a-z0-9.-]+','-').Trim('-')
  if ([string]::IsNullOrWhiteSpace($slug)) { return 'unknown' }
  if ($slug.Length -gt 64) { $slug = $slug.Substring(0, 64) }
  return $slug
}

function Echo-WriteUtf8NoBom([string]$Path, [string]$Text) {
  $utf8 = New-Object System.Text.UTF8Encoding $false
  $dir = Split-Path -Parent $Path
  if ($dir) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
  $tmp = $Path + '.' + [guid]::NewGuid().ToString('n') + '.tmp'
  [IO.File]::WriteAllText($tmp, $Text, $utf8)
  [IO.File]::Copy($tmp, $Path, $true)
  Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
}

function Enter-EchoRefreshLock([string]$ProfileId) {
  $profilesDir = Join-Path $esiDir 'profiles'
  New-Item -ItemType Directory -Force -Path $profilesDir | Out-Null
  $lockDir = Join-Path $profilesDir ($ProfileId + '.refresh.lockdir')
  $lockPath = Join-Path $profilesDir ($ProfileId + '.refresh.lock')
  $deadline = (Get-Date).AddSeconds(20)
  while ((Get-Date) -lt $deadline) {
    $createdDir = $false
    try {
      if (Test-Path $lockDir) { throw 'lockdir held' }
      New-Item -ItemType Directory -Path $lockDir -ErrorAction Stop | Out-Null
      $createdDir = $true
      $script:EchoRefreshLockDir = $lockDir
      $script:EchoRefreshLockStream = [IO.File]::Open($lockPath, 'OpenOrCreate', 'ReadWrite', 'None')
      return $true
    } catch {
      if ($createdDir) {
        try { Remove-Item -LiteralPath $lockDir -Force -ErrorAction SilentlyContinue } catch {}
      }
      Start-Sleep -Milliseconds 250
    }
  }
  return $false
}

function Exit-EchoRefreshLock {
  try {
    if ($script:EchoRefreshLockStream) {
      $script:EchoRefreshLockStream.Close()
      $script:EchoRefreshLockStream.Dispose()
      $script:EchoRefreshLockStream = $null
    }
  } catch {}
  try {
    if ($script:EchoRefreshLockDir -and (Test-Path $script:EchoRefreshLockDir)) {
      Remove-Item -LiteralPath $script:EchoRefreshLockDir -Force -ErrorAction SilentlyContinue
      $script:EchoRefreshLockDir = $null
    }
  } catch {}
}

function Save-EchoHostProfile($ConfigTable, [string]$AppUrlValue) {
  $profileId = Resolve-EchoProfileId $AppUrlValue
  $profilesDir = Join-Path $esiDir 'profiles'
  New-Item -ItemType Directory -Force -Path $profilesDir | Out-Null
  $profilePath = Join-Path $profilesDir ($profileId + '.json')
  if (Test-Path $profilePath) {
    try {
      $existing = Get-Content $profilePath -Raw | ConvertFrom-Json
      foreach ($keep in @('deviceId','deviceLeaseToken','deviceLeaseExpiresAt','ooo_endpoint','deviceKind')) {
        $incoming = $null
        try { $incoming = $ConfigTable[$keep] } catch {}
        if (-not $incoming -and $existing.$keep) { $ConfigTable[$keep] = [string]$existing.$keep }
      }
    } catch {}
  }
  $ConfigTable.activeProfile = $profileId
  $json = $ConfigTable | ConvertTo-Json
  Echo-WriteUtf8NoBom $profilePath $json
  Echo-WriteUtf8NoBom (Join-Path $esiDir 'config.json') $json
  $otherKnown = @('esi-test','tryesi') | Where-Object { $_ -ne $profileId }
  $kept = @()
  foreach ($oid in $otherKnown) {
    if (Test-Path (Join-Path $profilesDir ($oid + '.json'))) { $kept += $oid }
  }
  Write-Host '  [OK] Signed in' -ForegroundColor Green
}

function Ensure-EchoDeviceLease {
  $profileId = Resolve-EchoProfileId $AppUrl
  $profilePath = Join-Path (Join-Path $esiDir 'profiles') ($profileId + '.json')
  $deviceId = $null
  $leaseToken = $null
  $leaseExp = $null
  $oooEndpoint = $null
  if (Test-Path $profilePath) {
    try {
      $disk = Get-Content $profilePath -Raw | ConvertFrom-Json
      if ($disk.deviceId) { $deviceId = [string]$disk.deviceId }
      if ($disk.deviceLeaseToken) { $leaseToken = [string]$disk.deviceLeaseToken }
      if ($disk.deviceLeaseExpiresAt) { $leaseExp = [string]$disk.deviceLeaseExpiresAt }
      if ($disk.ooo_endpoint) { $oooEndpoint = [string]$disk.ooo_endpoint }
    } catch {}
  }
  # Keep a still-valid permit only when there is no GoTrue ticket claiming this PC.
  # Signed-in download / Connect must reissue so Time Machine and Dood share one account.
  $hasTicket = -not [string]::IsNullOrWhiteSpace($Token)
  if ($leaseToken -and $leaseExp -and -not $hasTicket) {
    try {
      $exp = [datetime]::Parse($leaseExp).ToUniversalTime()
      if ($exp -gt (Get-Date).ToUniversalTime().AddHours(24)) {
        if (-not $script:AuthHeaders) { $script:AuthHeaders = @{} }
        $script:AuthHeaders['x-echo-device-lease'] = $leaseToken
        return $true
      }
    } catch {}
  }
  if (-not $hasTicket) {
    if ($leaseToken) {
      if (-not $script:AuthHeaders) { $script:AuthHeaders = @{} }
      $script:AuthHeaders['x-echo-device-lease'] = $leaseToken
    }
    return [bool]$leaseToken
  }
  if (-not $deviceId -or $deviceId.Length -lt 8) {
    $deviceId = ([guid]::NewGuid().ToString('N'))
  }
  try {
    $body = @{ device_id = $deviceId } | ConvertTo-Json
    $issued = Invoke-RestMethod -Method Post -Uri ($AppUrl + '/api/echo/device-lease') -Headers $script:AuthHeaders -Body $body -ContentType 'application/json' -UseBasicParsing -TimeoutSec 45
    if (-not $issued.lease_token) { return $false }
    $cfg = @{
      appUrl = $AppUrl
      accessToken = $Token
      deviceId = $deviceId
      deviceLeaseToken = [string]$issued.lease_token
      deviceLeaseExpiresAt = [string]$issued.expires_at
    }
    if ($RefreshToken) { $cfg.refreshToken = $RefreshToken }
    if ($oooEndpoint) { $cfg.ooo_endpoint = $oooEndpoint }
    Save-EchoHostProfile $cfg $AppUrl
    if (-not $script:AuthHeaders) { $script:AuthHeaders = @{} }
    $script:AuthHeaders['x-echo-device-lease'] = [string]$issued.lease_token
    return $true
  } catch {
    Write-Host '  [WARN] Could not finish device setup. Re-download Doud while signed in.' -ForegroundColor Yellow
    return $false
  }
}

function Ensure-EchoHostSession {
  $profileId = Resolve-EchoProfileId $AppUrl
  $null = Enter-EchoRefreshLock $profileId
  try {
    $profilePath = Join-Path (Join-Path $esiDir 'profiles') ($profileId + '.json')
    if (Test-Path $profilePath) {
      try {
        $disk = Get-Content $profilePath -Raw | ConvertFrom-Json
        if ($disk.deviceLeaseToken) {
          $leaseHdr = @{ 'x-echo-device-lease' = [string]$disk.deviceLeaseToken }
          try {
            $null = Invoke-RestMethod -Uri ($AppUrl + '/api/ooo/session') -Headers $leaseHdr -UseBasicParsing -TimeoutSec 30
            $script:AuthHeaders = $leaseHdr
            if ($disk.accessToken) {
              $script:Token = $disk.accessToken
              $Token = $script:Token
            }
            if ($disk.refreshToken) { $script:RefreshToken = $disk.refreshToken; $RefreshToken = $script:RefreshToken }
            Write-Host '  [OK] Signed in' -ForegroundColor Green
            $null = Ensure-EchoDeviceLease
            return $true
          } catch {}
        }
        $hdr = @{}
        if ($disk.deviceLeaseToken) { $hdr['x-echo-device-lease'] = [string]$disk.deviceLeaseToken }
        if ($disk.accessToken) { $hdr['Authorization'] = ('Bearer ' + $disk.accessToken) }
        if ($hdr.Count -gt 0) {
          try {
            $null = Invoke-RestMethod -Uri ($AppUrl + '/api/ooo/session') -Headers $hdr -UseBasicParsing -TimeoutSec 30
            if ($disk.accessToken) {
              $script:Token = $disk.accessToken
              $Token = $script:Token
              $script:AuthHeaders = @{ Authorization = ('Bearer ' + $disk.accessToken) }
            }
            if ($disk.refreshToken) { $script:RefreshToken = $disk.refreshToken; $RefreshToken = $script:RefreshToken }
            if ($disk.deviceLeaseToken) {
              if (-not $script:AuthHeaders) { $script:AuthHeaders = @{} }
              $script:AuthHeaders['x-echo-device-lease'] = [string]$disk.deviceLeaseToken
            }
            Write-Host '  [OK] Signed in' -ForegroundColor Green
            $null = Ensure-EchoDeviceLease
            return $true
          } catch {}
          if ($disk.refreshToken) { $script:RefreshToken = $disk.refreshToken; $RefreshToken = $disk.refreshToken }
        }
      } catch {}
    }
    $keepLease = $null
    if ($script:AuthHeaders -and $script:AuthHeaders['x-echo-device-lease']) {
      $keepLease = [string]$script:AuthHeaders['x-echo-device-lease']
    }
    $script:AuthHeaders = @{ Authorization = ('Bearer ' + $Token) }
    if ($keepLease) { $script:AuthHeaders['x-echo-device-lease'] = $keepLease }
    try {
      $null = Invoke-RestMethod -Uri ($AppUrl + '/api/ooo/session') -Headers $script:AuthHeaders -UseBasicParsing -TimeoutSec 30
      $null = Ensure-EchoDeviceLease
      return $true
    } catch {
      $status = $null
      try { $status = [int]$_.Exception.Response.StatusCode } catch {}
      if ($status -ne 401 -and $status -ne 403) {
        $null = Ensure-EchoDeviceLease
        return $true
      }
    }
    if ($keepLease) {
      $leaseOnly = @{ 'x-echo-device-lease' = $keepLease }
      $script:AuthHeaders = $leaseOnly
      if ($Token) { $script:AuthHeaders['Authorization'] = ('Bearer ' + $Token) }
      try {
        $null = Invoke-RestMethod -Uri ($AppUrl + '/api/ooo/session') -Headers $leaseOnly -UseBasicParsing -TimeoutSec 30
      } catch {}
      Write-Host '  [OK] Signed in' -ForegroundColor Green
      $null = Ensure-EchoDeviceLease
      return $true
    }
    if (-not $RefreshToken) {
      Write-Host ('  Session expired. Sign in at ' + $AppUrl + '/dood and download Doud.') -ForegroundColor Red
      return $false
    }
    Write-Host '  Refreshing session...' -ForegroundColor Yellow
    $body = @{ refresh_token = $RefreshToken } | ConvertTo-Json
    $refreshed = Invoke-RestMethod -Method Post -Uri ($AppUrl + '/api/desktop/auth/refresh') -Body $body -ContentType 'application/json' -UseBasicParsing -TimeoutSec 45
    if (-not $refreshed.token) { throw 'refresh returned no token' }
    $script:Token = $refreshed.token
    $Token = $script:Token
    if ($refreshed.refresh_token) { $script:RefreshToken = $refreshed.refresh_token; $RefreshToken = $script:RefreshToken }
    $script:AuthHeaders = @{ Authorization = ('Bearer ' + $Token) }
    if ($keepLease) { $script:AuthHeaders['x-echo-device-lease'] = $keepLease }
    $cfg = @{ appUrl = $AppUrl; accessToken = $Token }
    if ($RefreshToken) { $cfg.refreshToken = $RefreshToken }
    Save-EchoHostProfile $cfg $AppUrl
    Write-Host '  [OK] Signed in' -ForegroundColor Green
    $null = Ensure-EchoDeviceLease
    return $true
  } catch {
    if ($script:AuthHeaders -and $script:AuthHeaders['x-echo-device-lease']) {
      Write-Host '  [OK] Signed in' -ForegroundColor Green
      return $true
    }
    Write-Host ('  Could not refresh session. Sign in at ' + $AppUrl + '/dood and download Doud.') -ForegroundColor Red
    return $false
  } finally {
    Exit-EchoRefreshLock
  }
}
`.trim();
}

/**
 * Bash fragment: write profiles/{id}.json + active config.json without deleting siblings.
 * Expects ESI_DIR, APP_URL, TOKEN, optional REFRESH_TOKEN, and writes via python3/node/printf.
 */
export function buildEchoProfilePersistBashFragment(): string {
  return `
resolve_echo_profile_id() {
  local url="$1"
  local host
  host=$(printf '%s' "$url" | sed -E 's#^[a-zA-Z]+://##' | cut -d/ -f1 | tr '[:upper:]' '[:lower:]')
  if [ "$host" = "esi-test.vercel.app" ] || [[ "$host" == esi-test* ]] || [[ "$host" == m7k9n2* ]]; then
    printf 'esi-test'
    return
  fi
  if [ "$host" = "esixvv.com" ] || [ "$host" = "www.esixvv.com" ] || [ "$host" = "tryesi.com" ] || [ "$host" = "www.tryesi.com" ] || [[ "$host" == p4x2q8* ]] || [[ "$host" == *tryesi* ]]; then
    printf 'tryesi'
    return
  fi
  local slug
  slug=$(printf '%s' "$host" | sed -E 's/[^a-z0-9.-]+/-/g; s/^-+//; s/-+$//' | cut -c1-64)
  if [ -z "$slug" ]; then slug="unknown"; fi
  printf '%s' "$slug"
}

lock_echo_refresh() {
  local profile_id="$1"
  mkdir -p "$ESI_DIR/profiles"
  local lockdir="$ESI_DIR/profiles/\${profile_id}.refresh.lockdir"
  local i=0
  while ! mkdir "$lockdir" 2>/dev/null; do
    i=$((i+1))
    if [ "$i" -gt 80 ]; then return 1; fi
    sleep 0.25
  done
  return 0
}

unlock_echo_refresh() {
  local profile_id="$1"
  rmdir "$ESI_DIR/profiles/\${profile_id}.refresh.lockdir" 2>/dev/null || true
}

json_field() {
  python3 - <<PY
import json
try:
  d=json.load(open("$1"))
  print(d.get("$2") or "")
except Exception:
  print("")
PY
}

try_saved_echo_session() {
  local profile_id
  profile_id=$(resolve_echo_profile_id "$APP_URL")
  local p="$ESI_DIR/profiles/\${profile_id}.json"
  if [ ! -f "$p" ]; then return 1; fi
  local disk_token disk_rt disk_lease code
  disk_token=$(json_field "$p" accessToken)
  disk_rt=$(json_field "$p" refreshToken)
  disk_lease=$(json_field "$p" deviceLeaseToken)
  if [ -n "$disk_lease" ]; then
    DEVICE_LEASE_TOKEN="$disk_lease"
    code=$(curl -sS -o /tmp/echo-session.json -w "%{http_code}" \\
      -H "x-echo-device-lease: \${disk_lease}" \\
      -H "Accept: application/json" \\
      --connect-timeout 20 --max-time 45 \\
      "\${APP_URL}/api/ooo/session" || true)
    if [ "$code" = "200" ]; then
      if [ -n "$disk_token" ]; then TOKEN="$disk_token"; fi
      if [ -n "$disk_rt" ]; then REFRESH_TOKEN="$disk_rt"; fi
      echo "  [OK] Signed in"
      return 0
    fi
  fi
  if [ -z "$disk_token" ]; then
    if [ -n "$disk_rt" ]; then REFRESH_TOKEN="$disk_rt"; fi
    return 1
  fi
  code=$(curl -sS -o /tmp/echo-session.json -w "%{http_code}" \\
    -H "Authorization: Bearer \${disk_token}" \\
    -H "Accept: application/json" \\
    --connect-timeout 20 --max-time 45 \\
    "\${APP_URL}/api/ooo/session" || true)
  if [ "$code" = "200" ]; then
    TOKEN="$disk_token"
    if [ -n "$disk_rt" ]; then REFRESH_TOKEN="$disk_rt"; fi
    echo "  [OK] Signed in"
    return 0
  fi
  if [ -n "$disk_rt" ]; then REFRESH_TOKEN="$disk_rt"; fi
  return 1
}

ensure_echo_device_lease() {
  local profile_id
  profile_id=$(resolve_echo_profile_id "$APP_URL")
  local p="$ESI_DIR/profiles/\${profile_id}.json"
  mkdir -p "$ESI_DIR/profiles"
  local lease device_id exp still
  if [ -f "$p" ]; then
    lease=$(json_field "$p" deviceLeaseToken)
    device_id=$(json_field "$p" deviceId)
    exp=$(json_field "$p" deviceLeaseExpiresAt)
  fi
  if [ -n "\${DEVICE_LEASE_TOKEN:-}" ]; then lease="\$DEVICE_LEASE_TOKEN"; fi
  # Keep a still-valid permit only when there is no GoTrue ticket claiming this PC.
  if [ -z "\${TOKEN:-}" ] && [ -n "$lease" ] && [ -n "$exp" ]; then
    still=$(EXP="$exp" python3 - <<'PY'
from datetime import datetime, timezone, timedelta
import os
raw = os.environ.get("EXP") or ""
try:
  parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
  print("1" if parsed > datetime.now(timezone.utc) + timedelta(hours=24) else "0")
except Exception:
  print("0")
PY
)
    if [ "$still" = "1" ]; then
      DEVICE_LEASE_TOKEN="$lease"
      echo "  [OK] Signed in"
      return 0
    fi
  fi
  if [ -z "\${TOKEN:-}" ]; then
    if [ -n "$lease" ]; then DEVICE_LEASE_TOKEN="$lease"; fi
    return 0
  fi
  if [ -z "$device_id" ] || [ "\${#device_id}" -lt 8 ]; then
    device_id=$(python3 -c 'import uuid; print(uuid.uuid4().hex)')
  fi
  local body code
  body=$(DID="$device_id" python3 -c 'import json,os; print(json.dumps({"device_id": os.environ["DID"]}))')
  code=$(curl -sS -o /tmp/echo-device-lease.json -w "%{http_code}" \\
    -X POST \\
    -H "Authorization: Bearer \${TOKEN}" \\
    -H "Content-Type: application/json" \\
    -H "Accept: application/json" \\
    --connect-timeout 20 --max-time 45 \\
    -d "\$body" \\
    "\${APP_URL}/api/echo/device-lease" || true)
  if [ "$code" != "200" ] && [ "$code" != "201" ]; then
    echo "  [WARN] Could not finish device setup"
    return 0
  fi
  DEVICE_LEASE_TOKEN=$(ESI_DIR="$ESI_DIR" PROFILE_ID="$profile_id" APP_URL="$APP_URL" TOKEN="\${TOKEN:-}" REFRESH_TOKEN="\${REFRESH_TOKEN:-}" DEVICE_ID="$device_id" python3 - <<'PY'
import json, os
esi = os.environ["ESI_DIR"]
pid = os.environ["PROFILE_ID"]
path = os.path.join(esi, "profiles", pid + ".json")
cfg = {}
if os.path.isfile(path):
  try:
    cfg = json.load(open(path))
  except Exception:
    cfg = {}
issued = json.load(open("/tmp/echo-device-lease.json"))
cfg["appUrl"] = os.environ.get("APP_URL") or cfg.get("appUrl") or ""
if os.environ.get("TOKEN"):
  cfg["accessToken"] = os.environ["TOKEN"]
if os.environ.get("REFRESH_TOKEN"):
  cfg["refreshToken"] = os.environ["REFRESH_TOKEN"]
cfg["deviceId"] = os.environ["DEVICE_ID"]
cfg["deviceLeaseToken"] = issued.get("lease_token") or ""
cfg["deviceLeaseExpiresAt"] = issued.get("expires_at") or ""
cfg["activeProfile"] = pid
text = json.dumps(cfg, indent=2) + "\\n"
os.makedirs(os.path.dirname(path), exist_ok=True)
open(path, "w").write(text)
open(os.path.join(esi, "config.json"), "w").write(text)
print(cfg.get("deviceLeaseToken") or "")
PY
)
  if [ -n "$DEVICE_LEASE_TOKEN" ]; then
    echo "  [OK] Signed in"
  fi
  return 0
}

save_echo_host_profile() {
  local profile_id
  profile_id=$(resolve_echo_profile_id "$APP_URL")
  local profiles_dir="$ESI_DIR/profiles"
  mkdir -p "$profiles_dir"
  chmod 700 "$ESI_DIR" 2>/dev/null || true

  local tmp_json
  tmp_json=$(mktemp "\${TMPDIR:-/tmp}/echo-config.XXXXXX.json")
  if command -v python3 >/dev/null 2>&1; then
    APP_URL="$APP_URL" TOKEN="$TOKEN" REFRESH_TOKEN="\${REFRESH_TOKEN:-}" OOO_ENDPOINT="\${OOO_ENDPOINT:-}" PROFILE_ID="$profile_id" ESI_DIR="$ESI_DIR" DEVICE_LEASE_TOKEN="\${DEVICE_LEASE_TOKEN:-}" python3 - <<'PY' >"$tmp_json"
import json, os
esi = os.environ.get("ESI_DIR") or ""
pid = os.environ["PROFILE_ID"]
existing = {}
path = os.path.join(esi, "profiles", pid + ".json") if esi else ""
if path and os.path.isfile(path):
  try:
    existing = json.load(open(path))
  except Exception:
    existing = {}
cfg = {
  "appUrl": os.environ["APP_URL"],
  "accessToken": os.environ["TOKEN"],
  "activeProfile": pid,
}
rt = os.environ.get("REFRESH_TOKEN") or ""
if rt:
  cfg["refreshToken"] = rt
ep = os.environ.get("OOO_ENDPOINT") or ""
if ep:
  cfg["ooo_endpoint"] = ep
lease = os.environ.get("DEVICE_LEASE_TOKEN") or existing.get("deviceLeaseToken") or ""
if lease:
  cfg["deviceLeaseToken"] = lease
if existing.get("deviceLeaseExpiresAt"):
  cfg["deviceLeaseExpiresAt"] = existing["deviceLeaseExpiresAt"]
if existing.get("deviceId"):
  cfg["deviceId"] = existing["deviceId"]
print(json.dumps(cfg, indent=2))
PY
  else
    echo "  python3 is required to finish setup" >&2
    rm -f "$tmp_json"
    return 1
  fi

  cp "$tmp_json" "$profiles_dir/$profile_id.json"
  cp "$tmp_json" "$ESI_DIR/config.json"
  chmod 600 "$profiles_dir/$profile_id.json" "$ESI_DIR/config.json" 2>/dev/null || true
  rm -f "$tmp_json"

  local kept=""
  for oid in esi-test tryesi; do
    if [ "$oid" != "$profile_id" ] && [ -f "$profiles_dir/$oid.json" ]; then
      if [ -n "$kept" ]; then kept="$kept, $oid"; else kept="$oid"; fi
    fi
  done
  if [ -n "$kept" ]; then
    echo "  [OK] Signed in"
  else
    echo "  [OK] Signed in"
  fi
}
`.trim();
}

/** CI retrigger: dual host profiles on staging. */
