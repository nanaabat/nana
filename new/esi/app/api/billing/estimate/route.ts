import { jsonOk } from "@/lib/api/http-error";
import { estimateCheckout, resolveBufferPercent } from "@/lib/billing/checkout-estimate";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { env } from "@/config/env";
import { TEAMS_CORE_MONTHLY_USD } from "@/lib/constants/teams";
import {
  monthlyUsdForCheckoutProduct,
  normalizeCheckoutProduct,
  parseCheckoutProduct,
} from "@/lib/pricing/checkout-product";
import type { BillingCycle } from "@/lib/pricing/tiers";
import { isIndividualPlanId } from "@/lib/pricing/individual-plans";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const product = parseCheckoutProduct(url.searchParams.get("product"));
  const normalized = normalizeCheckoutProduct(product);
  const isTeams = normalized === "teams-core";
  const isIndividual = isIndividualPlanId(normalized as string);
  const billingCycle: BillingCycle =
    isTeams || isIndividual
      ? "monthly"
      : url.searchParams.get("cycle") === "yearly"
        ? "yearly"
        : "monthly";
  const complimentary = url.searchParams.get("complimentary") === "1";
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);

  const monthlyUsd = isTeams
    ? TEAMS_CORE_MONTHLY_USD
    : monthlyUsdForCheckoutProduct(product) ?? undefined;

  const estimate = estimateCheckout({
    billingCycle,
    complimentary,
    bufferPercent: isIndividual ? 0 : bufferPercent,
    monthlyUsd,
    flat: isIndividual,
  });

  const periodLabel = isTeams ? "per user / month" : estimate.periodLabel;

  return jsonOk(request, {
    ...estimate,
    periodLabel,
    billingCycle,
    product: normalized,
    stripeConfigured: isStripeConfigured(),
  });
}
