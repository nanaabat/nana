/**
 * Detect access tokens that cannot work against the current Supabase / GoTrue host.
 * After the AWS self-host cutover, cloud ES256 JWTs make getUser hang then 403;
 * Desk looked frozen while every API waited on that path.
 */

function b64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    let payload = segment.replace(/-/g, "+").replace(/_/g, "/");
    while (payload.length % 4) payload += "=";
    const json =
      typeof atob === "function"
        ? atob(payload)
        : Buffer.from(payload, "base64").toString("utf8");
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function decodeJwtHeader(token: string): Record<string, unknown> | null {
  const parts = String(token || "").split(".");
  if (parts.length < 2) return null;
  return b64UrlJson(parts[0]!);
}

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = String(token || "").split(".");
  if (parts.length < 2) return null;
  return b64UrlJson(parts[1]!);
}

/**
 * True when this bearer token should not be sent to the live auth host.
 * Self-hosted GoTrue expects HS256; leftover Supabase Cloud tokens are often ES256.
 */
export function isIncompatibleSupabaseAccessToken(token: string | null | undefined): boolean {
  const raw = typeof token === "string" ? token.trim() : "";
  if (!raw) return false;

  const header = decodeJwtHeader(raw);
  const alg = String(header?.alg || "").trim().toUpperCase();
  // Reject asymmetric cloud JWTs (and anything that is not HS256).
  if (alg && alg !== "HS256") return true;

  const payload = decodeJwtPayload(raw);
  if (!payload) return true;

  const iss = String(payload.iss || "");
  if (/\.supabase\.co\b/i.test(iss)) return true;

  // PostgREST RLS expects role=authenticated on user access tokens.
  const role = String(payload.role || "").trim();
  if (role && role !== "authenticated") return true;

  return false;
}

/** True when JWT exp is missing or already past (30s skew). */
export function isExpiredAccessToken(token: string | null | undefined): boolean {
  const raw = typeof token === "string" ? token.trim() : "";
  if (!raw) return true;
  const payload = decodeJwtPayload(raw);
  const exp = Number(payload?.exp);
  if (!Number.isFinite(exp) || exp <= 0) return true;
  return exp * 1000 <= Date.now() - 30_000;
}
