import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";

/** True when a non-expired pending desktop auth request exists for this hash. */
export async function hasPendingDesktopExchange(
  exchangeKeyHashRaw: string,
): Promise<boolean> {
  const hash = normalizeDesktopExchangeKeyHash(exchangeKeyHashRaw);
  if (!/^[a-f0-9]{64}$/.test(hash)) return false;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const { data, error } = await admin
    .from("desktop_auth_requests")
    .select("id, expires_at, status")
    .eq("exchange_key_hash", hash)
    .eq("status", "pending")
    .maybeSingle();

  if (error || !data) return false;
  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) {
    return false;
  }
  return true;
}
