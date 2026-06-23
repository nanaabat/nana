import Stripe from "stripe";
import { env } from "@/config/env";
import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import { redeemInviteCode, validateInviteCode } from "@/lib/db/invite-codes";
import {
  findUserIdByStripeCustomerId,
  upsertUserSubscription,
} from "@/lib/db/subscriptions";
import type { SubscriptionStatus } from "@/types/billing";

let stripeClient: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return Boolean(env.STRIPE_SECRET_KEY?.trim() && env.STRIPE_PRICE_BETA_MONTHLY?.trim());
}

export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY, {
      apiVersion: "2025-02-24.acacia",
    });
  }
  return stripeClient;
}

function appUrl(path: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function createBetaCheckoutSession(params: {
  userId: string;
  email: string;
  inviteCode: string;
}): Promise<{ url: string }> {
  const validation = await validateInviteCode(params.inviteCode);
  if (!validation.ok) {
    throw new Error(`invite_${validation.reason}`);
  }

  const stripe = getStripe();
  const priceId = env.STRIPE_PRICE_BETA_MONTHLY;

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: params.email,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: appUrl("/billing?checkout=success"),
    cancel_url: appUrl("/beta?checkout=canceled"),
    client_reference_id: params.userId,
    metadata: {
      user_id: params.userId,
      invite_code_id: validation.invite.id,
      invite_code: validation.invite.code,
      cohort_id: validation.invite.cohort_id ?? "",
    },
    subscription_data: {
      metadata: {
        user_id: params.userId,
        invite_code_id: validation.invite.id,
      },
    },
  });

  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "beta.checkout.started",
    props: { invite_code_id: validation.invite.id },
    cohort_id: validation.invite.cohort_id,
    invite_code_id: validation.invite.id,
  });

  if (!session.url) {
    throw new Error("checkout_session_missing_url");
  }
  return { url: session.url };
}

export async function createCustomerPortalSession(params: {
  stripeCustomerId: string;
}): Promise<{ url: string }> {
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: params.stripeCustomerId,
    return_url: appUrl("/billing"),
  });
  return { url: session.url };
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

async function syncSubscriptionFromStripe(
  subscription: Stripe.Subscription,
  userIdHint?: string | null
): Promise<void> {
  const userId =
    userIdHint ??
    subscription.metadata.user_id ??
    (subscription.customer
      ? await findUserIdByStripeCustomerId(String(subscription.customer))
      : null);

  if (!userId) return;

  const status = mapStripeSubscriptionStatus(subscription.status);
  const current_period_end = subscription.current_period_end
    ? new Date(subscription.current_period_end * 1000).toISOString()
    : null;
  const canceled_at =
    status === "canceled" && subscription.canceled_at
      ? new Date(subscription.canceled_at * 1000).toISOString()
      : null;

  await upsertUserSubscription({
    user_id: userId,
    stripe_customer_id: String(subscription.customer),
    stripe_subscription_id: subscription.id,
    status,
    current_period_end,
    invite_code_id: subscription.metadata.invite_code_id ?? null,
    canceled_at,
  });
}

export async function handleStripeWebhook(
  rawBody: string,
  signature: string
): Promise<{ received: true }> {
  const stripe = getStripe();
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not configured");
  }

  const event = stripe.webhooks.constructEvent(rawBody, signature, secret);

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.client_reference_id ?? session.metadata?.user_id;
      if (!userId || !session.subscription) break;

      const subscription = await stripe.subscriptions.retrieve(String(session.subscription));
      await syncSubscriptionFromStripe(subscription, userId);

      const inviteCodeId = session.metadata?.invite_code_id;
      if (inviteCodeId) {
        try {
          await redeemInviteCode(inviteCodeId, userId);
        } catch {
          // Already redeemed — idempotent webhook retry
        }
      }

      await insertAnalyticsEventAdmin({
        user_id: userId,
        event: "beta.checkout.completed",
        props: { stripe_subscription_id: subscription.id },
        cohort_id: session.metadata?.cohort_id ?? null,
        invite_code_id: inviteCodeId ?? null,
        subscription_status: subscription.status,
      });
      break;
    }
    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      if (!invoice.subscription) break;
      const subscription = await stripe.subscriptions.retrieve(String(invoice.subscription));
      const userId = subscription.metadata.user_id;
      await syncSubscriptionFromStripe(subscription, userId);

      if (userId && invoice.billing_reason === "subscription_cycle") {
        await insertAnalyticsEventAdmin({
          user_id: userId,
          event: "beta.subscription.renewed",
          props: { invoice_id: invoice.id },
          subscription_status: subscription.status,
        });
      }
      break;
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      if (!invoice.subscription) break;
      const subscription = await stripe.subscriptions.retrieve(String(invoice.subscription));
      const userId = subscription.metadata.user_id;
      await syncSubscriptionFromStripe(subscription, userId);
      if (userId) {
        await insertAnalyticsEventAdmin({
          user_id: userId,
          event: "beta.subscription.payment_failed",
          props: { invoice_id: invoice.id },
          subscription_status: subscription.status,
        });
      }
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      await syncSubscriptionFromStripe(subscription, subscription.metadata.user_id);

      const userId = subscription.metadata.user_id;
      if (userId && event.type === "customer.subscription.deleted") {
        await insertAnalyticsEventAdmin({
          user_id: userId,
          event: "beta.subscription.canceled",
          subscription_status: "canceled",
        });
      }
      break;
    }
    default:
      break;
  }

  return { received: true };
}
