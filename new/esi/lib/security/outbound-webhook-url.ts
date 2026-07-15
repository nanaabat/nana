/**
 * Validate project-stored webhook URLs so they cannot be used as SSRF bait
 * if a dispatcher later fetches them from the server.
 */

const BLOCKED_HOST_SUFFIXES = [".local", ".internal", ".localhost"];
const BLOCKED_HOSTS = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
  "kubernetes.default",
  "kubernetes.default.svc",
]);

function isIpv4Literal(host: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
}

function parseIpv4(host: string): number[] | null {
  if (!isIpv4Literal(host)) return null;
  const parts = host.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return parts;
}

function isPrivateOrReservedIpv4(parts: number[]): boolean {
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16/12
  if (a === 192 && b === 168) return true; // 192.168/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isBlockedIpv6(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "::1" || h === "::") return true;
  if (h.startsWith("fc") || h.startsWith("fd")) return true; // ULA
  if (h.startsWith("fe80")) return true; // link-local
  if (h.startsWith("::ffff:")) {
    const mapped = h.slice("::ffff:".length);
    const parts = parseIpv4(mapped);
    if (parts && isPrivateOrReservedIpv4(parts)) return true;
  }
  return false;
}

export type OutboundWebhookUrlResult =
  | { ok: true; url: string }
  | { ok: false; reason: "invalid" | "scheme" | "credentials" | "host" | "private" };

/** Returns a normalized https URL safe to store for future outbound delivery. */
export function validateOutboundWebhookUrl(raw: string): OutboundWebhookUrlResult {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return { ok: false, reason: "invalid" };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "invalid" };
  }

  if (parsed.protocol !== "https:") return { ok: false, reason: "scheme" };
  if (parsed.username || parsed.password) return { ok: false, reason: "credentials" };

  const host = parsed.hostname.toLowerCase();
  if (!host) return { ok: false, reason: "host" };
  if (BLOCKED_HOSTS.has(host)) return { ok: false, reason: "host" };
  if (BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) return { ok: false, reason: "host" };

  const ipv4 = parseIpv4(host);
  if (ipv4 && isPrivateOrReservedIpv4(ipv4)) return { ok: false, reason: "private" };
  if (host.includes(":") && isBlockedIpv6(host)) return { ok: false, reason: "private" };

  return { ok: true, url: parsed.toString() };
}
