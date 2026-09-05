/**
 * Chains list labels: drop product-room suffixes so rooms read as people / #channels.
 * "MicroBuilder Vault" → "MicroBuilder"; "Beta Lounge" → "Beta".
 */

const ROOM_SUFFIX_RE = /\s+(Vault|Lounge|Chain)\s*$/i;

export function cleanChainDisplayName(name: string, fallback = "Chain"): string {
  const raw = String(name || "").trim();
  if (!raw) return fallback;
  const cleaned = raw.replace(ROOM_SUFFIX_RE, "").trim();
  return cleaned || raw || fallback;
}

/** Slack-style channel mark for lounge / team chain rooms. */
export function chainChannelLabel(slug: string): string {
  const s = String(slug || "")
    .trim()
    .replace(/^#/, "")
    .toLowerCase();
  if (!s) return "#chain";
  return `#${s}`;
}
