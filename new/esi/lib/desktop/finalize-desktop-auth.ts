import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";

export type FinalizeDesktopAuthResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

/**
 * Marks a `desktop_auth_requests` row as authenticated after the user session is valid.
 * Prefer service-role update when `SUPABASE_SERVICE_ROLE_KEY` is set (avoids RLS edge cases).
 */
export async function finalizeDesktopAuthRequest(
  supabase: SupabaseClient,
  exchangeKeyHashRaw: string
): Promise<FinalizeDesktopAuthResult> {
  const exchangeKeyHash = normalizeDesktopExchangeKeyHash(exchangeKeyHashRaw);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, status: 401, error: "Unauthorized (missing user session)" };
  }

  const sessionRes = await supabase.auth.getSession();
  const session = sessionRes.data?.session ?? null;
  const token = session?.access_token ?? null;
  const refreshToken = session?.refresh_token ?? null;

  const displayName =
    (user.user_metadata as Record<string, unknown> | undefined)?.name ??
    (user.user_metadata as Record<string, unknown> | undefined)?.full_name ??
    user.email ??
    null;

  const updatePayload = {
    user_id: user.id,
    user_email: user.email ?? null,
    user_display_name: displayName,
    status: "authenticated" as const,
    authenticated_at: new Date().toISOString(),
    supabase_access_token: token,
    supabase_refresh_token: refreshToken,
  };

  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? supabase;

  const { data: updatedRows, error } = await client
    .from("desktop_auth_requests")
    .update(updatePayload)
    .eq("exchange_key_hash", exchangeKeyHash)
    .eq("status", "pending")
    .select("id");

  if (error) {
    return { ok: false, status: 500, error: error.message };
  }

  if (!updatedRows?.length) {
    return {
      ok: false,
      status: 409,
      error:
        "No matching desktop sign-in request (wrong key, expired, or already completed). Start sign-in again from the desktop app.",
    };
  }

  return { ok: true };
}
