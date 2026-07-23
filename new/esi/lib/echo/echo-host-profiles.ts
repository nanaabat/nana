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
 * Expects $esiDir, $AppUrl, $Token, optional $RefreshToken, and $config hashtable with keys set.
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

function Save-EchoHostProfile($ConfigTable, [string]$AppUrlValue) {
  $profileId = Resolve-EchoProfileId $AppUrlValue
  $profilesDir = Join-Path $esiDir "profiles"
  New-Item -ItemType Directory -Force -Path $profilesDir | Out-Null
  $ConfigTable.activeProfile = $profileId
  $profilePath = Join-Path $profilesDir ($profileId + ".json")
  $ConfigTable | ConvertTo-Json | Set-Content -Path $profilePath -Encoding UTF8
  $ConfigTable | ConvertTo-Json | Set-Content -Path (Join-Path $esiDir "config.json") -Encoding UTF8
  $otherKnown = @('esi-test','tryesi') | Where-Object { $_ -ne $profileId }
  $kept = @()
  foreach ($oid in $otherKnown) {
    if (Test-Path (Join-Path $profilesDir ($oid + ".json"))) { $kept += $oid }
  }
  if ($kept.Count -gt 0) {
    Write-Host ("  [OK] Authorized " + $profileId + " (kept " + ($kept -join ', ') + " profile)") -ForegroundColor Green
  } else {
    Write-Host ("  [OK] Authorized " + $profileId + " (~/.esi/profiles/" + $profileId + ".json + config.json)") -ForegroundColor Green
  }
}
`.trim();
}

/** CI retrigger: dual host profiles on staging. */
