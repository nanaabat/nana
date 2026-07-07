import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isStripeConfigured, previewTax } from "@/lib/billing/stripe";
import {
  applyPriceBuffer,
  grossUpForStripeFee,
  resolveBufferPercent,
  subtotalForCycle,
} from "@/lib/billing/checkout-estimate";
import { env } from "@/config/env";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in first" });
  }
  if (!isStripeConfigured()) {
    return jsonError(request, 503, { code: "stripe_not_configured", message: "Billing is not configured yet" });
  }

  let body: {
    billing_cycle?: "monthly" | "yearly";
    country?: string;
    state?: string;
    postal_code?: string;
    line1?: string;
    city?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const cycle = body.billing_cycle === "yearly" ? "yearly" : "monthly";
  const subtotalUsd = subtotalForCycle(cycle);
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);
  const { bufferUsd, bufferedSubtotalUsd } = applyPriceBuffer(subtotalUsd, bufferPercent);
  const { chargeableUsd, processingFeeUsd } = grossUpForStripeFee(bufferedSubtotalUsd);

  const tax = await previewTax({
    amountUsd: chargeableUsd,
    address: {
      country: body.country,
      state: body.state,
      postalCode: body.postal_code,
      line1: body.line1,
      city: body.city,
    },
  });

  const totalUsd = Math.round((chargeableUsd + tax.taxUsd) * 100) / 100;

  return jsonOk(request, {
    subtotalUsd,
    bufferUsd,
    bufferPercent,
    processingFeeUsd,
    taxUsd: tax.taxUsd,
    taxRatePercent: tax.taxRatePercent,
    taxLabel: tax.jurisdiction,
    taxActive: tax.active,
    totalUsd,
    periodLabel: cycle === "yearly" ? "per year" : "per month",
  });
}
