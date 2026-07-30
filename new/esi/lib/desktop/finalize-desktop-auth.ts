import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";

export type FinalizeDesktopAuthResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

/**
 * Marks a `desktop_auth_requests` row as authenticated after the user session is valid.
 * Requires service-role (table is RLS-locked to service role only).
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

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return {
      ok: false,
      status: 503,
      error: "Desktop auth is not configured (SUPABASE_SERVICE_ROLE_KEY missing)",
    };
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

  const updatePayloadBase = {
    user_id: user.id,
    user_email: user.email ?? null,
    user_display_name: displayName,
    status: "authenticated" as const,
    authenticated_at: new Date().toISOString(),
    supabase_access_token: token,
  };
  const updatePayloadWithRefresh = {
    ...updatePayloadBase,
    supabase_refresh_token: refreshToken,
  };

  const updateOnce = async (payload: Record<string, unknown>) =>
    admin
      .from("desktop_auth_requests")
      .update(payload)
      .eq("exchange_key_hash", exchangeKeyHash)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .select("id");

  let { data: updatedRows, error } = await updateOnce(updatePayloadWithRefresh);
  const errorMessage = String(error?.message || "");
  const missingRefreshColumn =
    Boolean(errorMessage) &&
    /supabase_refresh_token/i.test(errorMessage) &&
    /(column|schema cache|does not exist|relation)/i.test(errorMessage);
  if (missingRefreshColumn) {
    ({ data: updatedRows, error } = await updateOnce(updatePayloadBase));
  }

  if (error) {
    console.error("[finalize-desktop-auth] update failed", error.message);
    return { ok: false, status: 500, error: "Failed to finalize desktop auth" };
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
