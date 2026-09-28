import type Stripe from "stripe";
import { env } from "@/config/env";
import { assertBillingEnvForCheckout } from "@/lib/billing/checkout-guards";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import { fetchUserSubscription, upsertUserSubscription } from "@/lib/db/subscriptions";
import {
  DOUD_CAMPUS_PRICING_PATH,
  DOUD_CAMPUS_STRIPE_PRODUCT,
  DOUD_CAMPUS_STUDENT_PRICE_CENTS,
  doudCampusPlan,
  type DoudCampusPlanId,
} from "@/lib/doud-campus/program";

const PRODUCT_NAME = "Doud Campus";
const PRODUCT_DESCRIPTION =
  "Student payment $11.11 per month, Doud Campus $33.33 for 3 months, $30 when those 3 months are paid in full, or $120 for a year.";

async function resolveCampusProductId(stripe: Stripe): Promise<string> {
  const key = DOUD_CAMPUS_STRIPE_PRODUCT;
  try {
    const found = await stripe.products.search({
      query: `metadata['esi_product']:'${key}' AND active:'true'`,
      limit: 1,
    });
    if (found.data[0]?.id) return found.data[0].id;
  } catch {
    // Search can be off for the key. Listing still finds the product.
  }

  const listed = await stripe.products.list({ limit: 100, active: true });
  const existing = listed.data.find((product) => product.metadata?.esi_product === key);
  if (existing?.id) return existing.id;

  const product = await stripe.products.create({
    name: PRODUCT_NAME,
    description: PRODUCT_DESCRIPTION,
    metadata: { esi_product: key },
  });
  return product.id;
}

/** One Stripe Price per campus plan. Amount, interval, and plan id must all match. */
async function resolveCampusPriceId(
  stripe: Stripe,
  productId: string,
  planId: DoudCampusPlanId,
): Promise<string> {
  const plan = doudCampusPlan(planId);
  if (!plan) throw new Error("invalid_campus_plan");
  const prices = await stripe.prices.list({ product: productId, active: true, limit: 100 });
  const match = prices.data.find(
    (price) =>
      price.currency === "usd" &&
      price.unit_amount === plan.cents &&
      price.recurring?.interval === plan.interval &&
      (price.recurring?.interval_count ?? 1) === plan.intervalCount &&
      price.metadata?.esi_plan === plan.id,
  );
  if (match?.id) return match.id;

  const price = await stripe.prices.create({
    product: productId,
    currency: "usd",
    unit_amount: plan.cents,
    recurring: { interval: plan.interval, interval_count: plan.intervalCount },
    metadata: {
      esi_product: DOUD_CAMPUS_STRIPE_PRODUCT,
      esi_plan: plan.id,
    },
  });
  return price.id;
}

function campusMeta(userId: string, planId: DoudCampusPlanId) {
  const plan = doudCampusPlan(planId);
  return {
    user_id: userId,
    product: DOUD_CAMPUS_STRIPE_PRODUCT,
    esi_product: DOUD_CAMPUS_STRIPE_PRODUCT,
    esi_plan: planId,
    billing_cycle: plan?.interval === "year" ? "yearly" : plan?.intervalCount === 3 ? "quarterly" : "monthly",
    amount_cents: String(plan?.cents ?? DOUD_CAMPUS_STUDENT_PRICE_CENTS),
  };
}

async function ensureCampusCustomer(stripe: Stripe, userId: string, email: string): Promise<string> {
  const existing = await fetchUserSubscription(userId).catch(() => null);
  const stored = existing?.stripe_customer_id?.trim() || "";
  if (stored) {
    try {
      await stripe.customers.update(stored, { email, metadata: { user_id: userId } });
      return stored;
    } catch {
      // Stored id can belong to the other Stripe mode. Create a fresh customer.
    }
  }
  const customer = await stripe.customers.create({
    email,
    metadata: { user_id: userId },
  });
  return customer.id;
}

function paymentIntentFromSubscription(subscription: Stripe.Subscription): Stripe.PaymentIntent | null {
  const invoice = subscription.latest_invoice as
    | (Stripe.Invoice & { payment_intent?: Stripe.PaymentIntent | string | null })
    | string
    | null;
  if (!invoice || typeof invoice === "string") return null;
  const intent = invoice.payment_intent;
  if (!intent || typeof intent === "string") return null;
  return intent;
}

/**
 * In-page card charge. Same Payment Element path as the other plans.
 * The first invoice is the campus plan they picked.
 */
export async function createDoudCampusStudentIntent(params: {
  userId: string;
  email: string;
  plan?: DoudCampusPlanId;
}): Promise<{ clientSecret: string; subscriptionId: string; amountUsd: number }> {
  const billing = assertBillingEnvForCheckout();
  if (!billing.ok) {
    throw new Error(billing.code);
  }
  const planId = params.plan ?? "month";
  const plan = doudCampusPlan(planId);
  if (!plan) throw new Error("invalid_campus_plan");
  const stripe = getStripe();
  const productId = await resolveCampusProductId(stripe);
  const priceId = await resolveCampusPriceId(stripe, productId, planId);
  const customerId = await ensureCampusCustomer(stripe, params.userId, params.email);

  try {
    const incompletes = await stripe.subscriptions.list({
      customer: customerId,
      status: "incomplete",
      limit: 20,
    });
    await Promise.all(
      incompletes.data
        .filter((sub) => sub.metadata?.product === DOUD_CAMPUS_STRIPE_PRODUCT)
        .map((sub) => stripe.subscriptions.cancel(sub.id).catch(() => null)),
    );
  } catch {
    // A leftover incomplete campus subscription can be canceled later.
  }

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: priceId, quantity: 1 }],
    payment_behavior: "default_incomplete",
    automatic_tax: { enabled: false },
    payment_settings: {
      save_default_payment_method: "on_subscription",
      payment_method_types: ["card"],
    },
    expand: ["latest_invoice.payment_intent"],
    metadata: campusMeta(params.userId, planId),
  });

  try {
    await upsertUserSubscription({
      user_id: params.userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscription.id,
      status: "incomplete",
      product: DOUD_CAMPUS_STRIPE_PRODUCT,
    });
  } catch {
    // The webhook can still write the row after the card succeeds.
  }

  const paymentIntent = paymentIntentFromSubscription(subscription);
  if (!paymentIntent?.client_secret) {
    throw new Error("subscription_missing_client_secret");
  }

  try {
    await insertAnalyticsEventAdmin({
      user_id: params.userId,
      event: "doud_campus.checkout.started",
      props: {
        product: DOUD_CAMPUS_STRIPE_PRODUCT,
        plan: planId,
        billing_cycle: campusMeta(params.userId, planId).billing_cycle,
        amount_cents: plan.cents,
        ui: "elements",
      },
    });
  } catch {
    // Payment still opens if analytics is down.
  }

  return {
    clientSecret: paymentIntent.client_secret,
    subscriptionId: subscription.id,
    amountUsd: plan.usd,
  };
}

/** Hosted Stripe Checkout for the campus plan they picked. */
export async function createDoudCampusStudentCheckout(params: {
  userId: string;
  email: string;
  plan?: DoudCampusPlanId;
  origin?: string;
}): Promise<{ url: string }> {
  if (!isStripeConfigured()) {
    throw new Error("stripe_not_configured");
  }
  const billing = assertBillingEnvForCheckout();
  if (!billing.ok) {
    throw new Error(billing.code);
  }
  const planId = params.plan ?? "month";
  const plan = doudCampusPlan(planId);
  if (!plan) throw new Error("invalid_campus_plan");
  const stripe = getStripe();
  const priceId = await resolveCampusPriceId(stripe, await resolveCampusProductId(stripe), planId);
  const customerId = await ensureCampusCustomer(stripe, params.userId, params.email);
  const meta = campusMeta(params.userId, planId);
  const origin = (params.origin || env.NEXT_PUBLIC_APP_URL).replace(/\/+$/, "");
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: params.userId,
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: meta,
    subscription_data: { metadata: meta },
    custom_text: {
      submit: {
        message: `${plan.title}. ${plan.body} Cancel in the Stripe Customer Portal. Canceling stops the next renewal.`,
      },
    },
    success_url: `${origin}/doudcampus?checkout=success&plan=${planId}`,
    cancel_url: `${origin}${DOUD_CAMPUS_PRICING_PATH}?checkout=canceled`,
  });
  try {
    await insertAnalyticsEventAdmin({
      user_id: params.userId,
      event: "doud_campus.checkout.started",
      props: {
        product: DOUD_CAMPUS_STRIPE_PRODUCT,
        plan: planId,
        billing_cycle: meta.billing_cycle,
        amount_cents: plan.cents,
        ui: "hosted",
      },
    });
  } catch {
    // Payment still opens if analytics is down.
  }
  if (!session.url) throw new Error("checkout_session_missing_url");
  return { url: session.url };
}
