/**
 * Flat Individual Stripe checkout (Pro / Pro Beta / Pro+ / Plus).
 * Charged amount equals list price. Card-only Payment Element.
 */
import Stripe from "stripe";
import { env } from "@/config/env";
import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import {
  inviteMetadata,
  resolveCheckoutInvite,
} from "@/lib/billing/checkout-invite";
import { isMissingStripeCustomerError } from "@/lib/billing/checkout-guards";
import { estimateCheckout } from "@/lib/billing/checkout-estimate";
import {
  FIRST_MONTH_FREE_TRIAL_DAYS,
  inviteGrantsFirstMonthFree,
} from "@/lib/billing/first-month-free";
import {
  fetchUserSubscription,
  upsertUserSubscription,
} from "@/lib/db/subscriptions";
import {
  getIndividualPlan,
  type IndividualPlanId,
} from "@/lib/pricing/individual-plans";
import { getStripe } from "@/lib/billing/stripe";
import type { BillingAddress } from "@/lib/billing/stripe";
import type { SubscriptionStatus } from "@/types/billing";

function envPriceIdForPlan(planId: IndividualPlanId): string | undefined {
  switch (planId) {
    case "pro":
      return env.STRIPE_PRICE_PRO_MONTHLY?.trim() || env.STRIPE_PRICE_GOS_MONTHLY?.trim();
    case "pro-beta":
      return (
        env.STRIPE_PRICE_PRO_BETA_MONTHLY?.trim() || env.STRIPE_PRICE_BETA_MONTHLY?.trim()
      );
    case "pro-plus":
      return env.STRIPE_PRICE_PRO_PLUS_MONTHLY?.trim();
    case "plus":
      return env.STRIPE_PRICE_PLUS_MONTHLY?.trim();
    default:
      return undefined;
  }
}

async function resolveIndividualCatalogProductId(
  stripe: Stripe,
  planId: IndividualPlanId
): Promise<string> {
  const plan = getIndividualPlan(planId);
  const dedicatedPriceId = envPriceIdForPlan(planId);
  if (dedicatedPriceId) {
    const basePrice = await stripe.prices.retrieve(dedicatedPriceId);
    return typeof basePrice.product === "string" ? basePrice.product : basePrice.product.id;
  }

  const key = plan.stripeProductKey;
  try {
    const found = await stripe.products.search({
      query: `metadata['esi_product']:'${key}' AND active:'true'`,
      limit: 1,
    });
    if (found.data[0]?.id) return found.data[0].id;
  } catch {
    // search may be unavailable
  }

  const listed = await stripe.products.list({ limit: 100, active: true });
  const existing = listed.data.find((p) => p.metadata?.esi_product === key);
  if (existing?.id) return existing.id;

  const product = await stripe.products.create({
    name: `Esi ${plan.label}`,
    description: plan.checkoutDescription,
    metadata: { esi_product: key },
  });

  await stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: Math.round(plan.monthlyUsd * 100),
    recurring: { interval: "month" },
    tax_behavior: "inclusive",
    metadata: { esi_product: key, role: "list_price", flat: "1" },
  });

  return product.id;
}

function mapStripeSubscriptionStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  switch (status) {
    case "active":
    case "past_due":
    case "canceled":
    case "incomplete":
    case "incomplete_expired":
    case "trialing":
    case "unpaid":
      return status;
    default:
      return "incomplete";
  }
}

async function ensureStripeCustomer(params: {
  stripe: Stripe;
  userId: string;
  email: string;
  address: {
    country: string;
    state?: string;
    postal_code?: string;
    line1?: string;
    line2?: string;
    city?: string;
  };
  existingCustomerId: string | null;
}): Promise<string> {
  const { stripe, userId, email, address, existingCustomerId } = params;
  if (existingCustomerId) {
    try {
      await stripe.customers.update(existingCustomerId, { address, email });
      return existingCustomerId;
    } catch (err) {
      if (!isMissingStripeCustomerError(err)) throw err;
    }
  }
  const customer = await stripe.customers.create({
    email,
    address,
    metadata: { user_id: userId },
  });
  return customer.id;
}

export async function createIndividualSubscriptionIntent(params: {
  userId: string;
  email: string;
  planId: IndividualPlanId;
  inviteCode?: string | null;
  address?: BillingAddress;
}): Promise<{
  clientSecret: string;
  subscriptionId: string;
  amountUsd: number;
  /** payment = charge now; setup = save card for first-month-free trial */
  collectionMode: "payment" | "setup";
  firstMonthFree: boolean;
}> {
  const plan = getIndividualPlan(params.planId);
  const resolved = await resolveCheckoutInvite(params.inviteCode, params.planId);
  if (!resolved.ok) {
    if (resolved.reason === "complimentary_use_activate") {
      throw new Error("invite_complimentary_use_activate");
    }
    throw new Error(`invite_${resolved.reason}`);
  }
  const invite = resolved.invite;
  const meta = inviteMetadata(invite);
  const firstMonthFree = inviteGrantsFirstMonthFree(invite, params.planId);

  const estimate = estimateCheckout({
    billingCycle: "monthly",
    monthlyUsd: plan.monthlyUsd,
    flat: true,
  });
  const unitAmount = Math.round(estimate.chargeableUsd * 100);

  const stripe = getStripe();
  const productId = await resolveIndividualCatalogProductId(stripe, params.planId);

  const address = params.address ?? {};
  const stripeAddress = {
    country: address.country || "US",
    state: address.state || undefined,
    postal_code: address.postalCode || undefined,
    line1: address.line1 || undefined,
    line2: address.line2 || undefined,
    city: address.city || undefined,
  };

  const existing = await fetchUserSubscription(params.userId);
  const customerId = await ensureStripeCustomer({
    stripe,
    userId: params.userId,
    email: params.email,
    address: stripeAddress,
    existingCustomerId: existing?.stripe_customer_id ?? null,
  });

  try {
    const incompletes = await stripe.subscriptions.list({
      customer: customerId,
      status: "incomplete",
      limit: 20,
    });
    await Promise.all(
      incompletes.data.map((sub) => stripe.subscriptions.cancel(sub.id).catch(() => null))
    );
  } catch {
    // best-effort cleanup
  }

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [
      {
        price_data: {
          currency: "usd",
          product: productId,
          unit_amount: unitAmount,
          recurring: { interval: "month" },
          tax_behavior: "inclusive",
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
    ...(firstMonthFree
      ? {
          trial_period_days: FIRST_MONTH_FREE_TRIAL_DAYS,
          trial_settings: {
            end_behavior: { missing_payment_method: "cancel" as const },
          },
          expand: ["pending_setup_intent"],
        }
      : {
          expand: ["latest_invoice.payment_intent"],
        }),
    metadata: {
      user_id: params.userId,
      product: plan.stripeProductKey,
      invite_code_id: meta.invite_code_id ?? "",
      invite_code: meta.invite_code,
      cohort_id: meta.cohort_id,
      billing_cycle: "monthly",
      subtotal_usd: estimate.subtotalUsd.toFixed(2),
      processing_fee_usd: "0.00",
      tax_usd: "0.00",
      flat: "1",
      first_month_free: firstMonthFree ? "1" : "",
    },
  });

  await upsertUserSubscription({
    user_id: params.userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    status: mapStripeSubscriptionStatus(subscription.status),
    invite_code_id: meta.invite_code_id ?? null,
    product: plan.stripeProductKey,
  });

  let clientSecret: string | null = null;
  let amountUsd = estimate.chargeableUsd;
  let collectionMode: "payment" | "setup" = "payment";

  if (firstMonthFree) {
    amountUsd = 0;
    const setupIntent = subscription.pending_setup_intent;
    if (setupIntent && typeof setupIntent !== "string" && setupIntent.client_secret) {
      clientSecret = setupIntent.client_secret;
      collectionMode = "setup";
    } else {
      // Some Stripe accounts still attach a $0 PaymentIntent on trial start.
      const invoice = subscription.latest_invoice as Stripe.Invoice | null;
      const paymentIntent =
        invoice && typeof invoice !== "string"
          ? (invoice.payment_intent as Stripe.PaymentIntent | null)
          : null;
      clientSecret = paymentIntent?.client_secret ?? null;
      collectionMode = "payment";
    }
  } else {
    const invoice = subscription.latest_invoice as Stripe.Invoice | null;
    const paymentIntent =
      invoice && typeof invoice !== "string"
        ? (invoice.payment_intent as Stripe.PaymentIntent | null)
        : null;
    clientSecret = paymentIntent?.client_secret ?? null;
    amountUsd =
      invoice && typeof invoice !== "string" && invoice.total != null
        ? invoice.total / 100
        : estimate.chargeableUsd;
  }

  if (!clientSecret) {
    throw new Error("subscription_missing_client_secret");
  }

  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "individual.checkout.started",
    props: {
      product: plan.stripeProductKey,
      billing_cycle: "monthly",
      ui: "elements",
      amount_usd: amountUsd,
      flat: true,
      first_month_free: firstMonthFree,
    },
    cohort_id: meta.cohort_id || null,
    invite_code_id: meta.invite_code_id,
  });

  return {
    clientSecret,
    subscriptionId: subscription.id,
    amountUsd,
    collectionMode,
    firstMonthFree,
  };
}
