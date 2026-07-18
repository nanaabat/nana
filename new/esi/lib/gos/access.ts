/**
 * GOS write access: public monthly subscription (no beta invite code).
 * Free = /explore only. Staff bypass for dogfood.
 */

import { isEmailAdmin } from "@/lib/auth/require-admin";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import {
  isSubscriptionStatusActive,
  shouldRequirePaidSubscription,
} from "@/lib/billing/require-subscription";
import { planLimits, planStorageBytes } from "@/lib/constants/plans";
import { GOS_CORE_MONTHLY_USD } from "@/lib/constants/gos";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import type { PlanSlug } from "@/types/user";
import { GOS_MAX_SHEET_BYTES } from "@/lib/gos/types";

export type GosAccessOk = { ok: true; plan: PlanSlug };
export type GosAccessDenied = {
  ok: false;
  status: 401 | 402 | 403;
  code: "unauthorized" | "gos_paid_required" | "forbidden";
  error: string;
};

export async function requireGosWriteAccess(params: {
  userId: string | null | undefined;
  email?: string | null;
}): Promise<GosAccessOk | GosAccessDenied> {
  const userId = String(params.userId || "").trim();
  if (!userId) {
    return { ok: false, status: 401, code: "unauthorized", error: "Unauthorized" };
  }

  if (await isEmailAdmin(params.email)) {
    return { ok: true, plan: "staff" };
  }

  // Local / Stripe-off: allow authenticated users so eng can dogfood GOS.
  if (!shouldRequirePaidSubscription()) {
    const plan = await resolvePlanForUser(userId, params.email);
    return { ok: true, plan };
  }

  const sub = await fetchUserSubscription(userId);
  if (!sub || !isSubscriptionStatusActive(sub.status)) {
    return {
      ok: false,
      status: 402,
      code: "gos_paid_required",
      error: `GOS requires a monthly subscription ($${GOS_CORE_MONTHLY_USD}/mo). Create an account, pay, and Seal. No beta invite code needed.`,
    };
  }

  const plan = await resolvePlanForUser(userId, params.email);
  return { ok: true, plan };
}

export function gosMaxSheetBytesForPlan(plan: PlanSlug): number {
  return Math.min(planLimits[plan].maxFileSizeBytes, GOS_MAX_SHEET_BYTES);
}

export function gosStorageCapBytesForPlan(plan: PlanSlug): number {
  return planStorageBytes[plan];
}

export function assertGosSheetWithinPlan(plan: PlanSlug, sheetBytes: number): void {
  const max = gosMaxSheetBytesForPlan(plan);
  if (!Number.isFinite(sheetBytes) || sheetBytes <= 0) {
    throw new Error("sheet total_size must be positive");
  }
  if (sheetBytes > max) {
    throw new Error(
      `Sheet is ${sheetBytes} bytes; plan ${plan} allows up to ${max} bytes per sheet`
    );
  }
}
