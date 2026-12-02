import type Stripe from "stripe";
import { isMissingStripeCustomerError } from "@/lib/billing/checkout-guards";
import { mapStripeSubscriptionStatus } from "@/lib/billing/reconcile-stripe-subscriptions";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import { fetchUserSubscription, upsertUserSubscription } from "@/lib/db/subscriptions";
import { userPaidDoudCampus } from "@/lib/doud-campus/access";
import {
  isDoudCampusBillingDelayed,
  stripePauseCollectionForDelayedCampus,
} from "@/lib/doud-campus/billing-delay";
import { applyDoudCampusBillingDelayToSubscription } from "@/lib/doud-campus/stripe-billing-pause";
import { doudCampusCollectPayment } from "@/lib/doud-campus/cohort-terms";
import {
  DOUD_CAMPUS_STRIPE_PRODUCT,
  DOUD_CAMPUS_STRIPE_PRODUCT_ID,
  DOUD_CAMPUS_TRIAL_DAYS,
  doudCampusCancelAtUnix,
  doudCampusCheckoutPlan,
  doudCampusSubscriptionPrice,
  type DoudCampusCheckoutId,
} from "@/lib/doud-campus/program";

function readUnitAmount(subscription: Stripe.Subscription): number | null {
  const price = subscription.items?.data?.[0]?.price;
  if (!price || typeof price === "string") return null;
  return typeof price.unit_amount === "number" ? price.unit_amount : null;
}

function readClientSecret(subscription: Stripe.Subscription): string | null {
  const invoice = subscription.latest_invoice;
  if (!invoice || typeof invoice === "string") return null;
  const paymentIntent = invoice.payment_intent as Stripe.PaymentIntent | string | null;
  if (!paymentIntent || typeof paymentIntent === "string") return null;
  return paymentIntent.client_secret ?? null;
}

function readSetupSecret(subscription: Stripe.Subscription): string | null {
  const setup = subscription.pending_setup_intent;
  if (!setup || typeof setup === "string") return null;
  return setup.client_secret ?? null;
}

/**
 * Payment Element subscription for the only campus plan.
 * $11.11 a month on prod_VLjb2FsZt9fg5q, a 30-day trial, and cancel_at after 3 months.
 * Confirms the Stripe price unit_amount is 1111 before returning a secret.
 */
export async function createDoudCampusSubscriptionIntent(params: {
  userId: string;
  email: string;
  planId: DoudCampusCheckoutId;
  /** Staff waived the first month. Card is saved. $0 today, then the plan price. */
  firstMonthFree?: boolean;
}): Promise<{
  clientSecret: string;
  subscriptionId: string;
  amountCents: number;
  amountUsd: number;
  collectionMode: "payment" | "setup";
  firstMonthFree: boolean;
}> {
  const plan = doudCampusCheckoutPlan(params.planId);
  if (!plan) throw new Error("invalid_campus_plan");
  if (!doudCampusCollectPayment()) throw new Error("campus_payment_disabled");
  if (await userPaidDoudCampus(params.userId)) throw new Error("campus_already_open");
  if (!isStripeConfigured()) throw new Error("stripe_not_configured");

  const billingDelayed = isDoudCampusBillingDelayed();
  const pauseCollection = stripePauseCollectionForDelayedCampus();
  const price = doudCampusSubscriptionPrice(plan);
  const stripe = getStripe();
  const productId = DOUD_CAMPUS_STRIPE_PRODUCT_ID;
  const cancelAt = doudCampusCancelAtUnix();

  const existing = await fetchUserSubscription(params.userId);
  let customerId = existing?.stripe_customer_id ?? null;
  if (customerId) {
    try {
      await stripe.customers.update(customerId, {
        email: params.email,
        metadata: { user_id: params.userId },
      });
    } catch (err) {
      if (!isMissingStripeCustomerError(err)) throw err;
      customerId = null;
    }
  }
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: params.email,
      metadata: { user_id: params.userId },
    });
    customerId = customer.id;
  }

  try {
    const incompletes = await stripe.subscriptions.list({
      customer: customerId,
      status: "incomplete",
      limit: 20,
    });
    await Promise.all(
      incompletes.data
        .filter((sub) => (sub.metadata?.esi_product || sub.metadata?.product) === DOUD_CAMPUS_STRIPE_PRODUCT)
        .map((sub) => stripe.subscriptions.cancel(sub.id).catch(() => null)),
    );
  } catch {
    // best-effort cleanup of abandoned campus checkouts
  }

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [
      {
        price_data: {
          currency: price.currency,
          product: productId,
          unit_amount: price.unit_amount,
          recurring: price.recurring,
          tax_behavior: price.tax_behavior,
        },
        quantity: 1,
      },
    ],
    automatic_tax: { enabled: false },
    payment_behavior: "default_incomplete",
    payment_settings: {
      save_default_payment_method: "on_subscription",
      payment_method_types: ["card"],
    },
    ...(pauseCollection ? { pause_collection: pauseCollection } : {}),
    trial_period_days: DOUD_CAMPUS_TRIAL_DAYS,
    cancel_at: cancelAt,
    trial_settings: {
      end_behavior: { missing_payment_method: "cancel" as const },
    },
    expand: ["pending_setup_intent" as const, "latest_invoice.payment_intent" as const],
    metadata: {
      user_id: params.userId,
      product: DOUD_CAMPUS_STRIPE_PRODUCT,
      esi_product: DOUD_CAMPUS_STRIPE_PRODUCT,
      esi_plan: plan.id,
      billing_cycle: "monthly",
      amount_cents: String(plan.cents),
      trial_days: String(DOUD_CAMPUS_TRIAL_DAYS),
      cancel_at: String(cancelAt),
      first_month_free: "1",
      esi_billing_delayed: billingDelayed ? "1" : "",
    },
  });

  if (billingDelayed) {
    await applyDoudCampusBillingDelayToSubscription(subscription.id).catch((err) => {
      console.error("[doud-campus/checkout] pause_collection failed:", err);
    });
  }

  const unitAmount = readUnitAmount(subscription);
  const setupSecret = readSetupSecret(subscription);
  const clientSecret = setupSecret ?? readClientSecret(subscription);
  if (unitAmount !== plan.cents || !clientSecret) {
    await stripe.subscriptions.cancel(subscription.id).catch(() => null);
    throw new Error(unitAmount !== plan.cents ? "campus_amount_mismatch" : "subscription_missing_client_secret");
  }

  await upsertUserSubscription({
    user_id: params.userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    status: mapStripeSubscriptionStatus(subscription.status),
    product: DOUD_CAMPUS_STRIPE_PRODUCT,
  });

  return {
    clientSecret,
    subscriptionId: subscription.id,
    amountCents: plan.cents,
    amountUsd: 0,
    collectionMode: setupSecret ? "setup" : "payment",
    firstMonthFree: true,
  };
}
