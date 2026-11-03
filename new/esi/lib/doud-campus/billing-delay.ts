import type Stripe from "stripe";

/**
 * Campus billing is off until staff sets ESI_DOUD_CAMPUS_BILLING_ENABLED=true on prod.
 * While off: card may be saved, Stripe must not charge (pause_collection + $0 checkout).
 */
export function isDoudCampusBillingEnabled(): boolean {
  return process.env.ESI_DOUD_CAMPUS_BILLING_ENABLED === "true";
}

export function isDoudCampusBillingDelayed(): boolean {
  return !isDoudCampusBillingEnabled();
}

/** Checkout and Stripe setup: $0 today, save card only. */
export function doudCampusSaveCardOnlyAtCheckout(): boolean {
  return isDoudCampusBillingDelayed();
}

export function stripePauseCollectionForDelayedCampus():
  | NonNullable<Stripe.SubscriptionCreateParams["pause_collection"]>
  | undefined {
  if (!isDoudCampusBillingDelayed()) return undefined;
  return { behavior: "void" };
}

export const DOUD_CAMPUS_BILLING_DELAYED_COPY =
  "Your card is saved for later. We will not charge until Doud Campus billing is turned on.";
