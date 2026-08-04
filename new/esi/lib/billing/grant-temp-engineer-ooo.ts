import {
  COMPLIMENTARY_ACCESS_DAYS,
  complimentaryPeriodEndIso,
} from "@/lib/billing/complimentary-period";
import { upsertUserSubscription } from "@/lib/db/subscriptions";
import { findAuthUserIdByEmail } from "@/lib/db/vault-collaborator-invites";
import {
  getOpenTempEngineerByEmail,
  isTempEngineerAccessLive,
  type TempEngineerAccessRow,
} from "@/lib/db/temporary-engineer-access";

/** Stripe/product key for complimentary temp-engineer OOO seats (maps to beta plan). */
export const TEMP_ENGINEER_OOO_PRODUCT = "temp_engineer";

export function periodEndForTempEngineer(row: Pick<TempEngineerAccessRow, "access_end_at">): string {
  if (row.access_end_at) {
    const endMs = Date.parse(row.access_end_at);
    if (Number.isFinite(endMs) && endMs > Date.now()) {
      return new Date(endMs).toISOString();
    }
  }
  return complimentaryPeriodEndIso(COMPLIMENTARY_ACCESS_DAYS);
}

/** True when Legal marked OOO models and the engagement is not ended. */
export async function hasTempEngineerOooGrant(email: string | null | undefined): Promise<boolean> {
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return false;
  const row = await getOpenTempEngineerByEmail(normalized);
  if (!row || row.status === "terminated") return false;
  if (!row.ooo_models_granted_at) return false;
  if (row.access_end_at) {
    const endMs = Date.parse(row.access_end_at);
    if (Number.isFinite(endMs) && endMs < Date.now()) return false;
  }
  // Prefer signed+live engagements; still honor an explicit Legal grant while invited.
  return row.status === "active" || row.status === "invited" || isTempEngineerAccessLive(row);
}

/**
 * Activate a complimentary OOO seat for a temp engineer (no Admin OS).
 * Requires they already have an auth account (signed in at least once).
 */
export async function grantTempEngineerOooSeat(params: {
  email: string;
  accessEndAt?: string | null;
}): Promise<
  | { ok: true; userId: string; current_period_end: string }
  | { ok: false; reason: "not_configured" | "no_auth_user" | "db_error"; detail?: string }
> {
  const email = params.email.trim().toLowerCase();
  const userId = await findAuthUserIdByEmail(email);
  if (!userId) {
    return {
      ok: false,
      reason: "no_auth_user",
      detail: "Engineer must sign in once with this email before OOO models unlock",
    };
  }

  const current_period_end = periodEndForTempEngineer({
    access_end_at: params.accessEndAt ?? null,
  });

  try {
    await upsertUserSubscription({
      user_id: userId,
      status: "active",
      current_period_end,
      stripe_customer_id: null,
      stripe_subscription_id: null,
      canceled_at: null,
      product: TEMP_ENGINEER_OOO_PRODUCT,
    });
  } catch (err) {
    return {
      ok: false,
      reason: "db_error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }

  return { ok: true, userId, current_period_end };
}

/** End the complimentary temp-engineer seat (does not touch paid Stripe seats). */
export async function revokeTempEngineerOooSeat(email: string): Promise<
  | { ok: true; revoked: boolean }
  | { ok: false; reason: "not_configured" | "db_error"; detail?: string }
> {
  const { createSupabaseServiceRoleClient } = await import("@/lib/db/service-role");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const userId = await findAuthUserIdByEmail(email);
  if (!userId) return { ok: true, revoked: false };

  const { data: row, error: readErr } = await admin
    .from("user_subscriptions")
    .select("product, stripe_subscription_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (readErr) return { ok: false, reason: "db_error", detail: readErr.message };
  if (!row) return { ok: true, revoked: false };

  const product = String((row as { product?: string | null }).product ?? "");
  const stripeSub = (row as { stripe_subscription_id?: string | null }).stripe_subscription_id;
  // Only revoke seats we created for temp engineers.
  if (product !== TEMP_ENGINEER_OOO_PRODUCT || stripeSub) {
    return { ok: true, revoked: false };
  }

  const now = new Date().toISOString();
  const { error } = await admin
    .from("user_subscriptions")
    .update({
      status: "canceled",
      canceled_at: now,
      current_period_end: now,
      updated_at: now,
    })
    .eq("user_id", userId)
    .eq("product", TEMP_ENGINEER_OOO_PRODUCT);

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  return { ok: true, revoked: true };
}
