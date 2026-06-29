import { jsonOk } from "@/lib/api/http-error";
import {
  applyPriceBuffer,
  estimateCheckout,
  grossUpForStripeFee,
  resolveBufferPercent,
  subtotalForCycle,
} from "@/lib/billing/checkout-estimate";
import { isStripeConfigured, previewTax } from "@/lib/billing/stripe";
import { env } from "@/config/env";
import type { BillingCycle } from "@/lib/pricing/tiers";

function geoFromRequest(request: Request): { country: string; region: string } {
  const url = new URL(request.url);
  const country =
    url.searchParams.get("country")?.toUpperCase() ||
    request.headers.get("x-vercel-ip-country")?.toUpperCase() ||
    request.headers.get("cf-ipcountry")?.toUpperCase() ||
    "US";
  const region =
    url.searchParams.get("region")?.toUpperCase() ||
    request.headers.get("x-vercel-ip-country-region")?.toUpperCase() ||
    "";
  return { country, region };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const billingCycle: BillingCycle = url.searchParams.get("cycle") === "yearly" ? "yearly" : "monthly";
  const complimentary = url.searchParams.get("complimentary") === "1";
  const overrideCountry = url.searchParams.get("country");
  const overrideRegion = url.searchParams.get("region");
  const detected = geoFromRequest(request);

  const country = overrideCountry?.toUpperCase() || detected.country;
  const region = overrideRegion?.toUpperCase() ?? detected.region;
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);

  let estimate = estimateCheckout({
    billingCycle,
    country,
    region,
    complimentary,
    bufferPercent,
  });

  if (!complimentary && isStripeConfigured()) {
    const subtotalUsd = subtotalForCycle(billingCycle);
    const { bufferedSubtotalUsd } = applyPriceBuffer(subtotalUsd, bufferPercent);
    const { chargeableUsd } = grossUpForStripeFee(bufferedSubtotalUsd);
    const tax = await previewTax({
      amountUsd: chargeableUsd,
      address: { country, state: region || undefined },
    });
    if (tax.active) {
      estimate = {
        ...estimate,
        taxUsd: tax.taxUsd,
        taxRatePercent: tax.taxRatePercent,
        taxLabel: tax.jurisdiction || estimate.taxLabel,
        totalUsd: Math.round((chargeableUsd + tax.taxUsd) * 100) / 100,
      };
    }
  }

  return jsonOk(request, {
    ...estimate,
    detected: { country: detected.country, region: detected.region },
    billingCycle,
  });
}
