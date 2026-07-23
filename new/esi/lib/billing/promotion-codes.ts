import type Stripe from "stripe";

export type CheckoutIntentMode = "payment" | "setup";

/** Normalize a customer-facing Stripe promotion code. */
export function normalizePromotionCode(code: string | null | undefined): string {
  return (code ?? "").trim().toUpperCase();
}

/**
 * Resolve an active Stripe Promotion Code id from the customer-facing code.
 * Returns null when no code was provided. Throws promotion_invalid when unknown/inactive.
 */
export async function resolveActivePromotionCodeId(
  stripe: Stripe,
  code: string | null | undefined
): Promise<string | null> {
  const normalized = normalizePromotionCode(code);
  if (!normalized) return null;

  const listed = await stripe.promotionCodes.list({
    code: normalized,
    active: true,
    limit: 1,
  });
  const promo = listed.data[0];
  if (!promo?.id) {
    throw new Error("promotion_invalid");
  }
  return promo.id;
}

/**
 * After subscription.create, return a PaymentIntent secret (normal charge) or a
 * SetupIntent secret when the first invoice is $0 (e.g. 100% first-month promo).
 */
export async function clientSecretForSubscriptionCheckout(params: {
  stripe: Stripe;
  customerId: string;
  subscription: Stripe.Subscription;
  userId: string;
  fallbackAmountUsd: number;
}): Promise<{
  clientSecret: string;
  amountUsd: number;
  intentMode: CheckoutIntentMode;
}> {
  const invoiceRaw = params.subscription.latest_invoice;
  const invoice =
    invoiceRaw && typeof invoiceRaw !== "string"
      ? (invoiceRaw as Stripe.Invoice)
      : null;

  const paymentIntentRaw = invoice?.payment_intent ?? null;
  const paymentIntent =
    paymentIntentRaw && typeof paymentIntentRaw !== "string"
      ? (paymentIntentRaw as Stripe.PaymentIntent)
      : null;

  if (paymentIntent?.client_secret) {
    return {
      clientSecret: paymentIntent.client_secret,
      amountUsd:
        invoice?.total != null ? invoice.total / 100 : params.fallbackAmountUsd,
      intentMode: "payment",
    };
  }

  if ((invoice?.total ?? null) === 0) {
    const setupIntent = await params.stripe.setupIntents.create({
      customer: params.customerId,
      payment_method_types: ["card"],
      usage: "off_session",
      metadata: {
        user_id: params.userId,
        subscription_id: params.subscription.id,
        purpose: "promo_zero_invoice_card_on_file",
      },
    });
    if (!setupIntent.client_secret) {
      throw new Error("setup_intent_missing_client_secret");
    }
    return {
      clientSecret: setupIntent.client_secret,
      amountUsd: 0,
      intentMode: "setup",
    };
  }

  throw new Error("subscription_missing_client_secret");
}
