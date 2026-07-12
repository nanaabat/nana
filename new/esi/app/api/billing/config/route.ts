import { jsonOk } from "@/lib/api/http-error";
import {
  assertBillingEnvForCheckout,
  isProductionBillingHost,
  stripeKeyMode,
} from "@/lib/billing/checkout-guards";
import { isStripeConfigured } from "@/lib/billing/stripe";
import { env } from "@/config/env";

/**
 * Checkout / promote probe. Returns mode labels (live|test|missing) only —
 * never raw key material.
 */
export async function GET(request: Request) {
  const guard = assertBillingEnvForCheckout();
  return jsonOk(request, {
    stripeConfigured: isStripeConfigured(),
    keyMode: stripeKeyMode(env.STRIPE_SECRET_KEY),
    publishableMode: stripeKeyMode(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY),
    productionHost: isProductionBillingHost(),
    billingEnvOk: guard.ok,
    ...(guard.ok ? {} : { billingEnvCode: guard.code }),
  });
}
