import { createHash } from "crypto";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

/** Keep predecessor -> successor long enough for overnight + a closed CAD host. */
export const ECHO_REFRESH_REUSE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type EchoRefreshReuseTokens = {
  token: string;
  refresh_token: string;
};

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function isMissingTable(message: string): boolean {
  return /echo_desktop_refresh_reuse|does not exist/i.test(message);
}

function asTokens(
  access: string | null | undefined,
  refresh: string | null | undefined,
): EchoRefreshReuseTokens | null {
  const token = typeof access === "string" ? access.trim() : "";
  const refreshToken = typeof refresh === "string" ? refresh.trim() : "";
  if (!token || !refreshToken) return null;
  return { token, refresh_token: refreshToken };
}

/**
 * If this refresh token was already rotated, return the successor pair.
 * Call this BEFORE supabase.auth.refreshSession so GoTrue does not revoke the family.
 */
export async function lookupDesktopRefreshReuse(
  presentedRefreshToken: string,
): Promise<EchoRefreshReuseTokens | null> {
  const hash = hashRefreshToken(presentedRefreshToken.trim());
  if (!hash) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  try {
    const { data, error } = await admin
      .from("echo_desktop_refresh_reuse")
      .select("successor_access_token, successor_refresh_token, expires_at")
      .eq("token_hash", hash)
      .maybeSingle();
    if (error) {
      if (!isMissingTable(error.message)) {
        console.error("[desktop-refresh-reuse] lookup failed", error.message.slice(0, 200));
      }
      return null;
    }
    if (!data) return null;
    const expires = data.expires_at ? Date.parse(String(data.expires_at)) : 0;
    if (expires && expires < Date.now()) {
      await admin.from("echo_desktop_refresh_reuse").delete().eq("token_hash", hash);
      return null;
    }
    return asTokens(data.successor_access_token, data.successor_refresh_token);
  } catch (err) {
    console.error(
      "[desktop-refresh-reuse] lookup threw",
      err instanceof Error ? err.message.slice(0, 200) : "error",
    );
    return null;
  }
}

/** Remember that `presentedRefreshToken` now maps to the new session pair. */
export async function recordDesktopRefreshReuse(
  presentedRefreshToken: string,
  accessToken: string,
  successorRefreshToken: string,
): Promise<void> {
  const presented = presentedRefreshToken.trim();
  const tokens = asTokens(accessToken, successorRefreshToken);
  if (!presented || !tokens) return;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const expiresAt = new Date(Date.now() + ECHO_REFRESH_REUSE_TTL_MS).toISOString();
  const hash = hashRefreshToken(presented);
  try {
    const { error } = await admin.from("echo_desktop_refresh_reuse").upsert(
      {
        token_hash: hash,
        successor_access_token: tokens.token,
        successor_refresh_token: tokens.refresh_token,
        expires_at: expiresAt,
      },
      { onConflict: "token_hash" },
    );
    if (error && !isMissingTable(error.message)) {
      console.error("[desktop-refresh-reuse] record failed", error.message.slice(0, 200));
    }
  } catch (err) {
    console.error(
      "[desktop-refresh-reuse] record threw",
      err instanceof Error ? err.message.slice(0, 200) : "error",
    );
  }
}
