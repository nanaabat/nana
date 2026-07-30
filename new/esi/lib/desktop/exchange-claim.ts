/**
 * Pure checks for desktop auth token exchange (no DB I/O).
 * Keeps handoff claim rules testable without mocking Supabase.
 */

export type DesktopExchangeRow = {
  id: string;
  status: string;
  user_id: string | null;
  device_id: string | null;
  expires_at?: string | null;
  supabase_access_token: string | null;
  supabase_refresh_token?: string | null;
};

export type ExchangeClaimDecision =
  | { ok: true }
  | { ok: false; status: number; error: string; markExpired?: boolean };

/** Opaque client errors: never include tokens, email, or DB details. */
export function desktopAuthClientError(
  status: number,
  error: string,
  extra?: Record<string, unknown>,
): { status: number; body: Record<string, unknown> } {
  const body: Record<string, unknown> = { error };
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (k === "error") continue;
      if (/token|email|password|card|secret|authorization/i.test(k)) continue;
      if (typeof v === "string" && /eyJ|refresh_token|access_token/i.test(v)) continue;
      body[k] = v;
    }
  }
  return { status, body };
}

export function evaluateDesktopExchangeClaim(
  row: DesktopExchangeRow | null,
  deviceId: string,
  nowMs: number = Date.now(),
): ExchangeClaimDecision {
  if (!row) {
    return { ok: false, status: 401, error: "Invalid or expired exchange key" };
  }

  if (!row.device_id || row.device_id !== deviceId) {
    return { ok: false, status: 401, error: "Invalid or expired exchange key" };
  }

  const expiresAtMs = row.expires_at ? Date.parse(row.expires_at) : NaN;
  if (Number.isFinite(expiresAtMs) && expiresAtMs <= nowMs) {
    return {
      ok: false,
      status: 401,
      error: "Invalid or expired exchange key",
      markExpired: true,
    };
  }

  if (row.status === "expired" || row.status === "exchanged") {
    return { ok: false, status: 401, error: "Invalid or expired exchange key" };
  }

  if (row.status !== "authenticated") {
    return {
      ok: false,
      status: 409,
      error: "Auth handoff not complete yet",
    };
  }

  if (!row.supabase_access_token) {
    return {
      ok: false,
      status: 500,
      error: "Auth finalized but token missing on server",
    };
  }

  return { ok: true };
}

/** True if a JSON error body looks like it leaked session material. */
export function desktopAuthErrorBodyLeaksSecrets(body: unknown): boolean {
  const text = typeof body === "string" ? body : JSON.stringify(body ?? {});
  return /refresh_token|access_token|"token"\s*:\s*"eyJ|Bearer\s+eyJ/i.test(text);
}
