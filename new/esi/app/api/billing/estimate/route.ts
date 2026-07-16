import { jsonOk } from "@/lib/api/http-error";
import { estimateCheckout, resolveBufferPercent } from "@/lib/billing/checkout-estimate";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { env } from "@/config/env";
import { GOS_CORE_MONTHLY_USD } from "@/lib/constants/gos";
import { TEAMS_CORE_MONTHLY_USD } from "@/lib/constants/teams";
import type { BillingCycle, CheckoutProduct } from "@/lib/pricing/tiers";

function parseProduct(raw: string | null): CheckoutProduct {
  if (raw === "gos") return "gos";
  if (raw === "teams-core") return "teams-core";
  return "beta-test";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const product = parseProduct(url.searchParams.get("product"));
  const billingCycle: BillingCycle =
    product === "gos" || product === "teams-core"
      ? "monthly"
      : url.searchParams.get("cycle") === "yearly"
        ? "yearly"
        : "monthly";
  const complimentary = url.searchParams.get("complimentary") === "1";
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);

  const monthlyUsd =
    product === "gos"
      ? GOS_CORE_MONTHLY_USD
      : product === "teams-core"
        ? TEAMS_CORE_MONTHLY_USD
        : undefined;

  const estimate = estimateCheckout({
    billingCycle,
    complimentary,
    bufferPercent,
    monthlyUsd,
  });

  const periodLabel =
    product === "teams-core" ? "per user / month" : estimate.periodLabel;

  return jsonOk(request, {
    ...estimate,
    periodLabel,
    billingCycle,
    product,
    stripeConfigured: isStripeConfigured(),
  });
}
