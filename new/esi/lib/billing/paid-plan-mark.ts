import type { PlanSlug } from "@/types/user";
import { planHasTimeMachineMark } from "@/lib/billing/time-machine-mark";

/** Visual tier for the paid tick next to a handle / name. */
export type PaidMarkTier = "plus" | "pro" | "pro_plus" | "beta" | "staff";

export function planPaidMarkTier(plan: PlanSlug | string | null | undefined): PaidMarkTier | null {
  if (!planHasTimeMachineMark(plan)) return null;
  const p = String(plan || "").trim().toLowerCase();
  if (p === "staff") return "staff";
  if (p === "beta") return "beta";
  if (p === "pro_plus") return "pro_plus";
  if (p === "pro") return "pro";
  return "plus";
}

export function paidMarkTitle(tier: PaidMarkTier): string {
  switch (tier) {
    case "staff":
      return "Staff";
    case "beta":
      return "Beta";
    case "pro_plus":
      return "Pro+";
    case "pro":
      return "Pro";
    default:
      return "Plus";
  }
}
