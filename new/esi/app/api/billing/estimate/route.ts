import { jsonOk } from "@/lib/api/http-error";
import { estimateCheckout, resolveBufferPercent } from "@/lib/billing/checkout-estimate";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { env } from "@/config/env";
import { GOS_CORE_MONTHLY_USD } from "@/lib/constants/gos";
import type { BillingCycle } from "@/lib/pricing/tiers";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const product = url.searchParams.get("product") === "gos" ? "gos" : "beta-test";
  const billingCycle: BillingCycle =
    product === "gos"
      ? "monthly"
      : url.searchParams.get("cycle") === "yearly"
        ? "yearly"
        : "monthly";
  const complimentary = url.searchParams.get("complimentary") === "1";
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);

  const estimate = estimateCheckout({
    billingCycle,
    complimentary,
    bufferPercent,
    monthlyUsd: product === "gos" ? GOS_CORE_MONTHLY_USD : undefined,
  });

  return jsonOk(request, {
    ...estimate,
    billingCycle,
    product,
    stripeConfigured: isStripeConfigured(),
  });
}
