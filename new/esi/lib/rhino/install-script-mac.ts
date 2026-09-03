/** One-click Echo setup for Rhino 8 on macOS (authorize + install net8.0 plugin). */

import { buildEchoProfilePersistBashFragment } from "@/lib/echo/echo-host-profiles";
import { ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";

const ECHO_PLUGIN_GUID = "4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b";

function shellSingleQuote(value: string): string {
  return value.replace(/'/g, `'\\''`);
}

/**
 * Bash body for EchoSetup-v*-rh8.command on macOS.
 * Downloads rhino8-mac.zip and installs into McNeel Plug-ins (same GUID as Windows).
 */
export function buildEchoSetupCommand(
  appUrl: string,
  accessToken: string,
  refreshToken?: string | null,
): string {
  const safeUrl = shellSingleQuote(appUrl.replace(/\/+$/, ""));
  const safeToken = shellSingleQuote(accessToken);
  const safeRefresh = shellSingleQuote(refreshToken ?? "");
  const profileFragment = buildEchoProfilePersistBashFragment();

  const script = `#!/bin/bash
# Dood - Esi (auto-install for Rhino 8 on macOS)
set -euo pipefail
EchoSetupVersion='${ECHO_SETUP_VERSION}'
APP_URL='${safeUrl}'
TOKEN='${safeToken}'
REFRESH_TOKEN='${safeRefresh}'
OOO_ENDPOINT=''
DEVICE_LEASE_TOKEN=''
ESI_DIR="\${HOME}/.esi"
EchoPluginGuid='${ECHO_PLUGIN_GUID}'
InstallDir="\${HOME}/Library/Application Support/McNeel/Rhinoceros/8.0/Plug-ins/Ooo Echo (\${EchoPluginGuid})"

echo ""
echo "  Dood v\${EchoSetupVersion}"
echo "  Installing Dood for Rhino 8 on macOS..."
echo ""

if ! command -v curl >/dev/null 2>&1; then
  echo "  curl is required." >&2
  exit 1
fi
if ! command -v unzip >/dev/null 2>&1; then
  echo "  unzip is required." >&2
  exit 1
fi
if ! command -v python3 >/dev/null 2>&1; then
  echo "  python3 is required to write ~/.esi/config.json" >&2
  exit 1
fi

${profileFragment}

ensure_echo_access_token() {
  local profile_id
  profile_id=$(resolve_echo_profile_id "\$APP_URL")
  lock_echo_refresh "\$profile_id" || true
  trap 'unlock_echo_refresh "$profile_id"' RETURN
  if try_saved_echo_session; then
    ensure_echo_device_lease || true
    return 0
  fi
  local code
  code=$(curl -sS -o /tmp/echo-session.json -w "%{http_code}" \\
    -H "Authorization: Bearer \${TOKEN}" \\
    -H "Accept: application/json" \\
    --connect-timeout 20 --max-time 45 \\
    "\${APP_URL}/api/ooo/session" || true)
  if [ "\$code" = "200" ]; then
    OOO_ENDPOINT=$(python3 - <<'PY'
import json
try:
  d=json.load(open("/tmp/echo-session.json"))
  print(d.get("ooo_endpoint") or "")
except Exception:
  print("")
PY
)
    ensure_echo_device_lease || true
    return 0
  fi
  if [ "\$code" != "401" ] && [ "\$code" != "403" ]; then
    echo "  Note: session check failed (HTTP \$code) - will retry download with current token"
    return 0
  fi
  if [ -z "\${REFRESH_TOKEN}" ]; then
    echo "  Session expired. Sign in at \${APP_URL}/models/ooo and download Dood."
    return 1
  fi
  echo "  Refreshing Esi session..."
  local body
  body=$(REFRESH_TOKEN="\$REFRESH_TOKEN" python3 - <<'PY'
import json, os
print(json.dumps({"refresh_token": os.environ["REFRESH_TOKEN"]}))
PY
)
  code=$(curl -sS -o /tmp/echo-refresh.json -w "%{http_code}" \\
    -X POST \\
    -H "Content-Type: application/json" \\
    -H "Accept: application/json" \\
    --connect-timeout 20 --max-time 45 \\
    -d "\$body" \\
    "\${APP_URL}/api/desktop/auth/refresh" || true)
  if [ "\$code" != "200" ]; then
    echo "  Could not refresh session (HTTP \$code)."
    echo "  Sign in at \${APP_URL}/models/ooo and download Dood."
    return 1
  fi
  TOKEN=$(python3 - <<'PY'
import json
d=json.load(open("/tmp/echo-refresh.json"))
print(d.get("token") or "")
PY
)
  if [ -z "\$TOKEN" ]; then
    echo "  Refresh returned no token."
    echo "  Sign in at \${APP_URL}/models/ooo and download Dood."
    return 1
  fi
  local new_rt
  new_rt=$(python3 - <<'PY'
import json
d=json.load(open("/tmp/echo-refresh.json"))
print(d.get("refresh_token") or "")
PY
)
  if [ -n "\$new_rt" ]; then REFRESH_TOKEN="\$new_rt"; fi
  echo "  [OK] Session refreshed"
  if [ -f "\$ESI_DIR/config.json" ]; then
    TOKEN="\$TOKEN" REFRESH_TOKEN="\$REFRESH_TOKEN" ESI_DIR="\$ESI_DIR" python3 - <<'PY'
import json, os
path = os.path.join(os.environ["ESI_DIR"], "config.json")
try:
  cfg = json.load(open(path))
except Exception:
  cfg = {}
cfg["accessToken"] = os.environ["TOKEN"]
rt = os.environ.get("REFRESH_TOKEN") or ""
if rt:
  cfg["refreshToken"] = rt
open(path, "w").write(json.dumps(cfg, indent=2) + "\\n")
PY
  fi
  ensure_echo_device_lease || true
  return 0
}

if ! ensure_echo_access_token; then exit 1; fi

mkdir -p "\$ESI_DIR"
save_echo_host_profile || exit 1
ensure_echo_device_lease || true
if [ -n "\${REFRESH_TOKEN}" ]; then
  echo "  [OK] refreshToken saved - Rhino can renew session after long idle"
else
  echo "  [WARN] No refreshToken in this download - parking permit still applies after first link."
  echo "         Sign in at \${APP_URL}/models/ooo and download Dood while the browser session is active."
fi

# Prefer quitting Rhino so plugin files are not locked.
if pgrep -x "Rhinoceros" >/dev/null 2>&1 || pgrep -x "Rhino" >/dev/null 2>&1; then
  echo "  Closing Rhino so Dood can install..."
  osascript -e 'quit app "Rhino 8"' >/dev/null 2>&1 || true
  osascript -e 'quit app "Rhinoceros"' >/dev/null 2>&1 || true
  sleep 2
fi

ZIP_PATH=$(mktemp "\${TMPDIR:-/tmp}/echo-rhino8-mac.XXXXXX.zip")
EXTRACT_DIR=$(mktemp -d "\${TMPDIR:-/tmp}/echo-rhino8-mac.XXXXXX")
cleanup() {
  rm -f "\$ZIP_PATH"
  rm -rf "\$EXTRACT_DIR"
}
trap cleanup EXIT

if ! ensure_echo_access_token; then exit 1; fi

echo "  Downloading plugin bundle (Rhino 8 Mac / net8.0)..."
HTTP_CODE=$(curl -sS -o "\$ZIP_PATH" -w "%{http_code}" \\
  -H "Authorization: Bearer \${TOKEN}" \\
  -H "x-echo-device-lease: \${DEVICE_LEASE_TOKEN}" \\
  -H "Accept: application/zip" \\
  --connect-timeout 30 --max-time 180 \\
  "\${APP_URL}/api/rhino/download?version=8&format=zip&platform=mac" || true)

if [ "\$HTTP_CODE" != "200" ]; then
  echo "  Failed to download plugin bundle (HTTP \$HTTP_CODE)."
  if [ "\$HTTP_CODE" = "401" ] || [ "\$HTTP_CODE" = "403" ]; then
    echo "  Hint: session expired mid-setup. Re-download Dood from \${APP_URL}/models/ooo."
  fi
  exit 1
fi

mkdir -p "\$InstallDir"
rm -rf "\${InstallDir:?}/"*
unzip -q -o "\$ZIP_PATH" -d "\$EXTRACT_DIR"

RHP=$(find "\$EXTRACT_DIR" -name "Ooo.Rhino.rhp" | head -n 1)
CLIENT=$(find "\$EXTRACT_DIR" -name "Ooo.Client.dll" | head -n 1)
if [ -z "\$RHP" ] || [ -z "\$CLIENT" ]; then
  echo "  Invalid plugin bundle (need Ooo.Rhino.rhp + Ooo.Client.dll together)."
  exit 1
fi

# Keep only the two files Windows/Mac EchoSetup expect.
find "\$InstallDir" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
cp "\$RHP" "\$InstallDir/Ooo.Rhino.rhp"
cp "\$CLIENT" "\$InstallDir/Ooo.Client.dll"

# Fail loudly if the downloaded .rhp is not this EchoSetup version (stale zip / lock skip).
if command -v python3 >/dev/null 2>&1; then
  if ! python3 - "\$InstallDir/Ooo.Rhino.rhp" "\$EchoSetupVersion" <<'PY'
import pathlib, sys
path, expected = sys.argv[1], sys.argv[2]
b = pathlib.Path(path).read_bytes()
needle = expected.encode("utf-16le")
if needle not in b:
    raise SystemExit(1)
PY
  then
    echo "  Installed plugin version mismatch."
    echo "  Expected UTF-16 marker v\$EchoSetupVersion inside Ooo.Rhino.rhp."
    echo "  Quit Rhino completely, then re-download Dood from \${APP_URL}/models/ooo."
    exit 1
  fi
  echo "  [OK] On-disk Ooo.Rhino.rhp contains v\$EchoSetupVersion"
else
  echo "  [WARN] python3 missing - skipped on-disk version marker check"
fi

# Clear quarantine on installed binaries when possible.
if command -v xattr >/dev/null 2>&1; then
  xattr -dr com.apple.quarantine "\$InstallDir" 2>/dev/null || true
fi

echo "  [OK] Dood installed for Rhino 8"
echo "       \$InstallDir"
echo ""
echo "  Next:"
echo "    1. Restart Rhino 8"
echo "    2. Open a saved .3dm"
echo "    3. Run: OooConnect"
echo ""
echo "  Gatekeeper tip: if macOS blocks this .command on first run, right-click the file"
echo "  and choose Open (or clear quarantine: xattr -d com.apple.quarantine <file>)."
echo ""
ECHO_SETUP_VERSION="\$EchoSetupVersion" APP_URL="\$APP_URL" python3 - <<'PY'
import json, os, datetime
esi = os.path.join(os.environ["HOME"], ".esi")
os.makedirs(esi, exist_ok=True)
stamp = {
  "adapter": "dood",
  "setup_version": os.environ.get("ECHO_SETUP_VERSION") or "",
  "enabled_at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
  "app_url": os.environ.get("APP_URL") or "",
}
open(os.path.join(esi, "dood-setup.json"), "w").write(json.dumps(stamp, indent=2) + "\\n")
PY
echo "  [OK] Wrote ~/.esi/dood-setup.json"
echo "  Done! Models appear in Dood from your Esi account."
echo ""
`;

  if (/[^\x09\x0A\x0D\x20-\x7E]/.test(script)) {
    throw new Error(
      "EchoSetup Mac bash payload must be ASCII-only (found non-ASCII). Replace em-dashes/smart quotes.",
    );
  }
  return script;
}
