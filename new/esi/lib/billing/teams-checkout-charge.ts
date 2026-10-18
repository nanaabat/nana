/**
 * Stripe line-item math for Teams checkout (kept out of teams-plans.ts to avoid
 * teams-plans → checkout-estimate → tiers → teams-plans circular imports).
 */
import { env } from "@/config/env";
import {
  applyPriceBuffer,
  grossUpForStripeFee,
  resolveBufferPercent,
  subtotalForCycle,
} from "@/lib/billing/checkout-estimate";
import {
  getTeamsPlan,
  teamsCheckoutSeatQuantity,
  type TeamsPlanId,
} from "@/lib/pricing/teams-plans";

export type TeamsCheckoutCharge = {
  subtotalUsd: number;
  processingFeeUsd: number;
  chargeableUsd: number;
  unitAmount: number;
  quantity: number;
};

/** Per-seat cents × quantity for Stripe subscription line items. */
export function teamsCheckoutCharge(planId: TeamsPlanId): TeamsCheckoutCharge {
  const plan = getTeamsPlan(planId);
  const quantity = teamsCheckoutSeatQuantity(planId);
  const subtotalUsd = plan.monthlyUsd * quantity;

  if (plan.flatCheckout) {
    const chargeableUsd = Math.round(subtotalUsd * 100) / 100;
    return {
      subtotalUsd,
      processingFeeUsd: 0,
      chargeableUsd,
      unitAmount: Math.round(plan.monthlyUsd * 100),
      quantity,
    };
  }

  const perSeatSubtotal = subtotalForCycle("monthly", plan.monthlyUsd);
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);
  const { bufferedSubtotalUsd } = applyPriceBuffer(perSeatSubtotal, bufferPercent);
  const { chargeableUsd, processingFeeUsd } = grossUpForStripeFee(bufferedSubtotalUsd);
  return {
    subtotalUsd: perSeatSubtotal * quantity,
    processingFeeUsd: processingFeeUsd * quantity,
    chargeableUsd: chargeableUsd * quantity,
    unitAmount: Math.round(chargeableUsd * 100),
    quantity,
  };
}
