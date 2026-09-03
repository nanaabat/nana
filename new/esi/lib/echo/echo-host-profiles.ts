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
  if ($h -eq 'tryesi.com' -or $h -eq 'www.tryesi.com' -or $h.StartsWith('p4x2q8') -or $h.Contains('tryesi')) { return 'tryesi' }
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
  $ConfigTable.activeProfile = $profileId
  $json = $ConfigTable | ConvertTo-Json
  $profilePath = Join-Path $profilesDir ($profileId + '.json')
  Echo-WriteUtf8NoBom $profilePath $json
  Echo-WriteUtf8NoBom (Join-Path $esiDir 'config.json') $json
  $otherKnown = @('esi-test','tryesi') | Where-Object { $_ -ne $profileId }
  $kept = @()
  foreach ($oid in $otherKnown) {
    if (Test-Path (Join-Path $profilesDir ($oid + '.json'))) { $kept += $oid }
  }
  if ($kept.Count -gt 0) {
    Write-Host ("  [OK] Authorized " + $profileId + " (kept " + ($kept -join ', ') + " profile)") -ForegroundColor Green
  } else {
    Write-Host ("  [OK] Authorized " + $profileId + " (~/.esi/profiles/" + $profileId + ".json + config.json)") -ForegroundColor Green
  }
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
  if ($leaseToken -and $leaseExp) {
    try {
      $exp = [datetime]::Parse($leaseExp).ToUniversalTime()
      if ($exp -gt (Get-Date).ToUniversalTime().AddHours(24)) {
        Write-Host '  [OK] Device lease still valid' -ForegroundColor Green
        return $true
      }
    } catch {}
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
    Write-Host '  [OK] Device lease written for this PC' -ForegroundColor Green
    return $true
  } catch {
    Write-Host ('  Device lease skipped: ' + $_.Exception.Message) -ForegroundColor Yellow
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
            Write-Host ('  [OK] Using saved ' + $profileId + ' session') -ForegroundColor Green
            $null = Ensure-EchoDeviceLease
            return $true
          } catch {}
          if ($disk.refreshToken) { $script:RefreshToken = $disk.refreshToken; $RefreshToken = $disk.refreshToken }
        }
      } catch {}
    }
    $script:AuthHeaders = @{ Authorization = ('Bearer ' + $Token) }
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
    if (-not $RefreshToken) {
      Write-Host ('  Session expired. Re-download from ' + $AppUrl + '/echo') -ForegroundColor Red
      return $false
    }
    Write-Host '  Refreshing Esi session...' -ForegroundColor Yellow
    $body = @{ refresh_token = $RefreshToken } | ConvertTo-Json
    $refreshed = Invoke-RestMethod -Method Post -Uri ($AppUrl + '/api/desktop/auth/refresh') -Body $body -ContentType 'application/json' -UseBasicParsing -TimeoutSec 45
    if (-not $refreshed.token) { throw 'refresh returned no token' }
    $script:Token = $refreshed.token
    $Token = $script:Token
    if ($refreshed.refresh_token) { $script:RefreshToken = $refreshed.refresh_token; $RefreshToken = $script:RefreshToken }
    $script:AuthHeaders = @{ Authorization = ('Bearer ' + $Token) }
    $cfg = @{ appUrl = $AppUrl; accessToken = $Token }
    if ($RefreshToken) { $cfg.refreshToken = $RefreshToken }
    Save-EchoHostProfile $cfg $AppUrl
    Write-Host '  [OK] Session refreshed' -ForegroundColor Green
    $null = Ensure-EchoDeviceLease
    return $true
  } catch {
    Write-Host ('  Could not refresh session: ' + $_.Exception.Message) -ForegroundColor Red
    Write-Host ('  Sign in again at ' + $AppUrl + '/echo and re-download Echo Setup.') -ForegroundColor Yellow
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
  if [ "$host" = "tryesi.com" ] || [ "$host" = "www.tryesi.com" ] || [[ "$host" == p4x2q8* ]] || [[ "$host" == *tryesi* ]]; then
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

try_saved_echo_session() {
  local profile_id
  profile_id=$(resolve_echo_profile_id "$APP_URL")
  local p="$ESI_DIR/profiles/\${profile_id}.json"
  if [ ! -f "$p" ]; then return 1; fi
  local disk_token disk_rt
  disk_token=$(python3 - <<PY
import json
try:
  d=json.load(open("$p"))
  print(d.get("accessToken") or "")
except Exception:
  print("")
PY
)
  disk_rt=$(python3 - <<PY
import json
try:
  d=json.load(open("$p"))
  print(d.get("refreshToken") or "")
except Exception:
  print("")
PY
)
  if [ -z "$disk_token" ]; then return 1; fi
  local code
  code=$(curl -sS -o /tmp/echo-session.json -w "%{http_code}" \\
    -H "Authorization: Bearer \${disk_token}" \\
    -H "Accept: application/json" \\
    --connect-timeout 20 --max-time 45 \\
    "\${APP_URL}/api/ooo/session" || true)
  if [ "$code" = "200" ]; then
    TOKEN="$disk_token"
    if [ -n "$disk_rt" ]; then REFRESH_TOKEN="$disk_rt"; fi
    echo "  [OK] Using saved \${profile_id} session"
    return 0
  fi
  if [ -n "$disk_rt" ]; then REFRESH_TOKEN="$disk_rt"; fi
  return 1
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
    APP_URL="$APP_URL" TOKEN="$TOKEN" REFRESH_TOKEN="\${REFRESH_TOKEN:-}" OOO_ENDPOINT="\${OOO_ENDPOINT:-}" PROFILE_ID="$profile_id" python3 - <<'PY' >"$tmp_json"
import json, os
cfg = {
  "appUrl": os.environ["APP_URL"],
  "accessToken": os.environ["TOKEN"],
  "activeProfile": os.environ["PROFILE_ID"],
}
rt = os.environ.get("REFRESH_TOKEN") or ""
if rt:
  cfg["refreshToken"] = rt
ep = os.environ.get("OOO_ENDPOINT") or ""
if ep:
  cfg["ooo_endpoint"] = ep
print(json.dumps(cfg, indent=2))
PY
  else
    echo "  python3 is required to write ~/.esi/config.json" >&2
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
    echo "  [OK] Authorized $profile_id (kept $kept profile)"
  else
    echo "  [OK] Authorized $profile_id (~/.esi/profiles/$profile_id.json + config.json)"
  fi
}
`.trim();
}

/** CI retrigger: dual host profiles on staging. */
