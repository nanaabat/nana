import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { sha256Hex } from "@/lib/security/bearer-token-limits";

/**
 * Persist one-time consumption of HMAC bearer links (careers book, etc.).
 * Fail open on DB outage only for verify-before-consume callers that also have
 * domain checks (already_booked); prefer fail closed when consuming.
 */
export async function isBearerTokenConsumed(rawToken: string): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !rawToken.trim()) return false;
  const tokenHash = sha256Hex(rawToken.trim());
  const { data, error } = await admin
    .from("esi_consumed_bearer_tokens")
    .select("token_hash")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error) {
    if (/esi_consumed_bearer_tokens|relation|does not exist/i.test(error.message)) {
      return false;
    }
    console.error("[consumed-bearer] lookup", error.message);
    return false;
  }
  return Boolean(data?.token_hash);
}

export async function consumeBearerToken(input: {
  rawToken: string;
  purpose: string;
  expiresAtUnixSec: number;
}): Promise<{ ok: true } | { ok: false; reason: "already_consumed" | "db_error" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !input.rawToken.trim()) {
    return { ok: false, reason: "db_error" };
  }
  const tokenHash = sha256Hex(input.rawToken.trim());
  const expiresAt = new Date(
    Math.max(input.expiresAtUnixSec, Math.floor(Date.now() / 1000) + 60) * 1000,
  ).toISOString();

  const { error } = await admin.from("esi_consumed_bearer_tokens").insert({
    token_hash: tokenHash,
    purpose: input.purpose.slice(0, 64),
    expires_at: expiresAt,
  });

  if (error) {
    if (/duplicate|unique/i.test(error.message)) {
      return { ok: false, reason: "already_consumed" };
    }
    if (/esi_consumed_bearer_tokens|relation|does not exist/i.test(error.message)) {
      // Migration not applied yet — fail open so booking still works; domain checks remain.
      console.warn("[consumed-bearer] table missing; skip consume");
      return { ok: true };
    }
    console.error("[consumed-bearer] insert", error.message);
    return { ok: false, reason: "db_error" };
  }
  return { ok: true };
}
