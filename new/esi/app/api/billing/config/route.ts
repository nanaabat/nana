import { jsonOk } from "@/lib/api/http-error";
import { assertBillingEnvForCheckout, isProductionBillingHost } from "@/lib/billing/checkout-guards";
import { isStripeConfigured } from "@/lib/billing/stripe";

/** Public checkout probe — no Stripe key modes or env fingerprinting. */
export async function GET(request: Request) {
  const guard = assertBillingEnvForCheckout();
  return jsonOk(request, {
    stripeConfigured: isStripeConfigured() && guard.ok,
    productionHost: isProductionBillingHost(),
  });
}
