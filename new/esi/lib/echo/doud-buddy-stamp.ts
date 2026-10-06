/**
 * Doud buddy stamp written by Dood Setup into ~/.esi/hey-dood.json.
 *
 * quiet: normal Dood. Same plugin and panel as voice. Listen / sketch stay asleep.
 * voice: Doud listens after load (no welcome), talks after a wake, points, and runs
 *        named Dood commands. Seal never Lands. Land only when the phrase said land.
 *
 * A developer unlock ({"unlock": true}) is kept when the quiet setup runs so a
 * hand-unlocked machine is not silently reset by a plain re-install.
 */

import type { DoodBuddy } from "@/lib/rhino/echo-setup-version";

export const DOUD_BUDDY_FILE = "hey-dood.json";

export function doudBuddyStampJson(buddy: DoodBuddy): string {
  return JSON.stringify({ buddy, unlock: buddy === "voice" });
}

/** PowerShell (Windows Rhino + Illustrator setups). Expects $esiDir to exist. */
export function buildDoudBuddyStampPsFragment(buddy: DoodBuddy): string {
  const json = doudBuddyStampJson(buddy).replace(/'/g, "''");
  const keepUnlock =
    buddy === "quiet"
      ? `
$doudKeep = $false
if (Test-Path $doudFile) {
  try { $doudKeep = ((Get-Content -LiteralPath $doudFile -Raw) -match '"unlock"\\s*:\\s*true') } catch {}
}
if (-not $doudKeep) {`
      : `if ($true) {`;
  return `# Doud buddy stamp (${buddy})
$doudFile = Join-Path $esiDir "${DOUD_BUDDY_FILE}"
${keepUnlock}
  [IO.File]::WriteAllText($doudFile, '${json}', (New-Object System.Text.UTF8Encoding $false))
}
`;
}

/** Bash (macOS Rhino .command). Expects $ESI_DIR to exist. */
export function buildDoudBuddyStampShFragment(buddy: DoodBuddy): string {
  const json = doudBuddyStampJson(buddy).replace(/'/g, `'\\''`);
  const guard =
    buddy === "quiet"
      ? `if ! grep -Eq '"unlock"[[:space:]]*:[[:space:]]*true' "$DOUD_FILE" 2>/dev/null; then`
      : `if true; then`;
  return `# Doud buddy stamp (${buddy})
DOUD_FILE="$ESI_DIR/${DOUD_BUDDY_FILE}"
${guard}
  printf '%s' '${json}' > "$DOUD_FILE"
fi
`;
}
