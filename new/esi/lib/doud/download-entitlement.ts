/**
 * Who may download the Doud Desktop Host from wedoudin.com.
 *
 * - Signed out: send to sign-in.
 * - Admins (ESI_ADMIN_EMAILS or team admins in the DB): paywall waived.
 * - Current paid beta users: any paid plan or an active `user_subscriptions`
 *   row (Stripe $20/mo seat or a complimentary invite-code seat), or a paid team seat.
 * - Everyone else: paywall (existing /checkout paid beta flow).
 *
 * When the paid beta gate is off (ESI_BETA_REQUIRE_SUBSCRIPTION=0, or no Stripe key),
 * any signed-in user can download, matching OOO connect.
 */

import { isEmailAdmin } from "@/lib/auth/require-admin";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import { shouldRequirePaidSubscription } from "@/lib/billing/require-subscription";
import { userHoldsTeamSeat } from "@/lib/db/seat-memory";

export type DoudDownloadAllowReason = "admin" | "paid_beta" | "team_seat" | "paywall_off";

export type DoudDownloadEntitlement =
  | { status: "signed_out" }
  | { status: "allowed"; reason: DoudDownloadAllowReason }
  | { status: "paywall" };

export type DoudDownloadUser = {
  id: string;
  email?: string | null;
};

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

export async function resolveDoudDownloadEntitlement(
  user: DoudDownloadUser | null | undefined,
): Promise<DoudDownloadEntitlement> {
  if (!user?.id) return { status: "signed_out" };
  const email = user.email?.trim() || null;

  if (email && (await safe(() => isEmailAdmin(email), false))) {
    return { status: "allowed", reason: "admin" };
  }

  if (await safe(() => isBetaEngineerUser(user.id, email), false)) {
    return { status: "allowed", reason: "paid_beta" };
  }

  if (await safe(() => userHoldsTeamSeat(user.id), false)) {
    return { status: "allowed", reason: "team_seat" };
  }

  if (!shouldRequirePaidSubscription()) {
    return { status: "allowed", reason: "paywall_off" };
  }

  return { status: "paywall" };
}

/** Paid beta checkout used for the paywall (invite code + $20/mo Stripe). */
export const DOUD_DOWNLOAD_CHECKOUT_PATH = "/checkout";
export const DOUD_DOWNLOAD_PRICING_PATH = "/pricing";
/** Kept here. The conflicted public-hosts file follows main, which does not export this. */
export const DOUD_GET_DOUD_PATH = "/get-doud";
export const DOUD_DOWNLOAD_PAGE_PATH = DOUD_GET_DOUD_PATH;
