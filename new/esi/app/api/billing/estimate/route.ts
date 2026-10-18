import { jsonOk } from "@/lib/api/http-error";
import { estimateCheckout, resolveBufferPercent } from "@/lib/billing/checkout-estimate";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { env } from "@/config/env";
import {
  monthlyUsdForCheckoutProduct,
  normalizeCheckoutProduct,
  parseCheckoutProduct,
  isTeamsCheckoutProduct,
} from "@/lib/pricing/checkout-product";
import type { BillingCycle } from "@/lib/pricing/tiers";
import { isIndividualPlanId } from "@/lib/pricing/individual-plans";
import { getTeamsPlan, isTeamsPlanId } from "@/lib/pricing/teams-plans";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const product = parseCheckoutProduct(url.searchParams.get("product"));
  const normalized = normalizeCheckoutProduct(product);
  const isTeams = isTeamsCheckoutProduct(normalized);
  const isIndividual = isIndividualPlanId(normalized as string);
  const billingCycle: BillingCycle =
    isTeams || isIndividual
      ? "monthly"
      : url.searchParams.get("cycle") === "yearly"
        ? "yearly"
        : "monthly";
  const complimentary = url.searchParams.get("complimentary") === "1";
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);

  const monthlyUsd = monthlyUsdForCheckoutProduct(product) ?? undefined;
  const teamsFlat =
    isTeamsPlanId(normalized) && Boolean(getTeamsPlan(normalized).flatCheckout);

  const estimate = estimateCheckout({
    billingCycle,
    complimentary,
    bufferPercent: isIndividual || teamsFlat ? 0 : bufferPercent,
    monthlyUsd,
    flat: isIndividual || teamsFlat,
  });

  const periodLabel =
    normalized === "teams-premium-pack5"
      ? "per month · 5 seats"
      : isTeams
        ? "per user / month"
        : estimate.periodLabel;

  return jsonOk(request, {
    ...estimate,
    periodLabel,
    billingCycle,
    product: normalized,
    stripeConfigured: isStripeConfigured(),
  });
}
