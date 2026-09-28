import { env } from "@/config/env";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import {
  DOUD_CAMPUS_STRIPE_PRODUCT,
  doudCampusCheckoutPlan,
  type DoudCampusCheckoutId,
} from "@/lib/doud-campus/program";

function appUrl(path: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Hosted Stripe Checkout for a Doud Campus student price.
 * Uses price_data for that plan. Does not use the Esi Pro or Pro Beta price ids.
 */
export async function createDoudCampusStudentCheckout(params: {
  userId: string;
  email: string;
  planId: DoudCampusCheckoutId;
}): Promise<{ url: string }> {
  const plan = doudCampusCheckoutPlan(params.planId);
  if (!plan) throw new Error("invalid_campus_plan");
  if (!isStripeConfigured()) throw new Error("stripe_not_configured");

  const stripe = getStripe();
  const session = await stripe.checkout.sessions.create({
    mode: plan.mode,
    customer_email: params.email,
    client_reference_id: params.userId,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: plan.cents,
          recurring: { interval: plan.interval, interval_count: plan.intervalCount },
          product_data: {
            name: "Doud Campus",
            description: plan.stripeNote,
          },
        },
      },
    ],
    metadata: {
      user_id: params.userId,
      product: DOUD_CAMPUS_STRIPE_PRODUCT,
      esi_product: DOUD_CAMPUS_STRIPE_PRODUCT,
      esi_plan: plan.id,
      billing_cycle: plan.interval === "year" ? "yearly" : plan.intervalCount === 3 ? "quarterly" : "monthly",
      amount_cents: String(plan.cents),
    },
    subscription_data: {
      metadata: {
        user_id: params.userId,
        product: DOUD_CAMPUS_STRIPE_PRODUCT,
        esi_product: DOUD_CAMPUS_STRIPE_PRODUCT,
        esi_plan: plan.id,
      },
    },
    custom_text: {
      submit: { message: plan.stripeNote },
    },
    success_url: appUrl("/doudcampus?checkout=success"),
    cancel_url: appUrl("/doudcampus?checkout=canceled"),
  });
  if (!session.url) throw new Error("checkout_session_missing_url");
  return { url: session.url };
}
