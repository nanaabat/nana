/**
 * Repair user_subscriptions when AWS RDS was restored or migrated without billing rows.
 * Stripe remains source of truth for paid Pro Beta / Individual seats.
 * (App uses supabase-js against self-hosted GoTrue/PostgREST on AWS; not Supabase Cloud.)
 */
import type Stripe from "stripe";
import { redeemInviteCode } from "@/lib/db/invite-codes";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import {
  fetchUserSubscription,
  findUserIdByStripeCustomerId,
  upsertUserSubscription,
} from "@/lib/db/subscriptions";
import { findAuthUserIdByEmail } from "@/lib/db/vault-collaborator-invites";
import type { SubscriptionStatus, UserSubscriptionRow } from "@/types/billing";

export type ReconcileResult = {
  synced: boolean;
  active: boolean;
  status: SubscriptionStatus | null;
  product: string | null;
  subscription_id: string | null;
  reason?: string;
};

/** Avoid Stripe round-trips on every layout render for free / already-healed users. */
const healAttemptedAt = new Map<string, number>();
const HEAL_COOLDOWN_MS = 5 * 60 * 1000;

/**
 * True when local mirror is missing or stale vs Stripe (typical after AWS RDS wipe / restore).
 * Complimentary (no Stripe ids) seats are never healed from Stripe.
 */
export function subscriptionNeedsStripeRepair(
  row: Pick<
    UserSubscriptionRow,
    "status" | "stripe_customer_id" | "stripe_subscription_id" | "current_period_end"
  > | null | undefined
): boolean {
  if (!row) return true;
  if (isSubscriptionRowActive(row)) return false;
  return Boolean(row.stripe_customer_id || row.stripe_subscription_id);
}

/**
 * Best-effort Stripe → user_subscriptions heal used by plan resolve and billing status.
 * Throttled per user so unpaid accounts without a row do not hammer Stripe every request.
 */
export async function maybeReconcileUserSubscriptionFromStripe(params: {
  userId: string;
  email?: string | null;
  /** Skip cooldown (admin / explicit billing status). */
  force?: boolean;
}): Promise<ReconcileResult | null> {
  const existing = await fetchUserSubscription(params.userId);
  if (!subscriptionNeedsStripeRepair(existing)) return null;

  if (!params.force) {
    const last = healAttemptedAt.get(params.userId) ?? 0;
    if (Date.now() - last < HEAL_COOLDOWN_MS) return null;
  }
  healAttemptedAt.set(params.userId, Date.now());

  try {
    return await reconcileUserSubscriptionFromStripe({
      userId: params.userId,
      email: params.email,
    });
  } catch (err) {
    console.warn("[billing] reconcile heal failed", err);
    return null;
  }
}

async function stripeClient() {
  const { getStripe } = await import("@/lib/billing/stripe");
  return getStripe();
}

async function stripeConfigured(): Promise<boolean> {
  const { isStripeConfigured } = await import("@/lib/billing/stripe");
  return isStripeConfigured();
}

const ACTIVEISH: Stripe.Subscription.Status[] = ["active", "trialing", "past_due"];

export function mapStripeSubscriptionStatus(
  status: Stripe.Subscription.Status
): SubscriptionStatus {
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

/** Read product key from subscription / price / product metadata. */
export function resolveStripeProductKey(subscription: Stripe.Subscription): string | null {
  const meta = subscription.metadata ?? {};
  const fromMeta =
    String(meta.product || meta.esi_product || "")
      .trim() || null;
  if (fromMeta) return fromMeta;

  const item = subscription.items?.data?.[0];
  const price = item?.price;
  if (price && typeof price !== "string") {
    const priceMeta = String(price.metadata?.esi_product || "").trim();
    if (priceMeta) return priceMeta;
    const product = price.product;
    if (product && typeof product === "object" && "metadata" in product) {
      const pMeta = String((product as Stripe.Product).metadata?.esi_product || "").trim();
      if (pMeta) return pMeta;
    }
  }

  // Legacy paid beta checkouts often omitted product metadata.
  return "pro_beta";
}

export function pickPreferredStripeSubscription(
  subs: Stripe.Subscription[]
): Stripe.Subscription | null {
  if (!subs.length) return null;
  const rank = (s: Stripe.Subscription) => {
    if (s.status === "active") return 0;
    if (s.status === "trialing") return 1;
    if (s.status === "past_due") return 2;
    if (s.status === "incomplete") return 3;
    return 9;
  };
  return [...subs].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

async function listSubscriptionsForCustomer(
  stripe: Stripe,
  customerId: string
): Promise<Stripe.Subscription[]> {
  const out: Stripe.Subscription[] = [];
  for (const status of ["active", "trialing", "past_due", "incomplete", "all"] as const) {
    const listed = await stripe.subscriptions.list({
      customer: customerId,
      status,
      limit: 20,
    });
    for (const sub of listed.data) {
      if (!out.some((s) => s.id === sub.id)) out.push(sub);
    }
  }
  return out;
}

async function findStripeCustomersForUser(params: {
  stripe: Stripe;
  userId: string;
  email?: string | null;
  knownCustomerId?: string | null;
}): Promise<string[]> {
  const ids = new Set<string>();
  const known = params.knownCustomerId?.trim();
  if (known) ids.add(known);

  try {
    const byMeta = await params.stripe.customers.search({
      query: `metadata['user_id']:'${params.userId}'`,
      limit: 10,
    });
    for (const c of byMeta.data) ids.add(c.id);
  } catch {
    // Customer search may be unavailable on older Stripe accounts.
  }

  const email = params.email?.trim().toLowerCase();
  if (email) {
    const listed = await params.stripe.customers.list({ email, limit: 10 });
    for (const c of listed.data) {
      const metaUid = String(c.metadata?.user_id || "").trim();
      if (!metaUid || metaUid === params.userId) ids.add(c.id);
    }
  }

  return [...ids];
}

export async function resolveUserIdForStripeSubscription(
  subscription: Stripe.Subscription,
  userIdHint?: string | null
): Promise<string | null> {
  const hinted = userIdHint?.trim();
  if (hinted) return hinted;

  const metaUid = String(subscription.metadata?.user_id || "").trim();
  if (metaUid) return metaUid;

  const customerId = String(subscription.customer || "").trim();
  if (!customerId) return null;

  const fromDb = await findUserIdByStripeCustomerId(customerId);
  if (fromDb) return fromDb;

  const stripe = await stripeClient();
  const customer = await stripe.customers.retrieve(customerId);
  if (customer.deleted) return null;

  const customerMetaUid = String(customer.metadata?.user_id || "").trim();
  if (customerMetaUid) return customerMetaUid;

  const email = customer.email?.trim().toLowerCase();
  if (email) {
    const userId = await findAuthUserIdByEmail(email);
    if (userId) return userId;
  }

  return null;
}

export async function applyStripeSubscriptionMirror(
  subscription: Stripe.Subscription,
  userIdHint?: string | null
): Promise<string | null> {
  const userId = await resolveUserIdForStripeSubscription(subscription, userIdHint);
  if (!userId) return null;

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
    invite_code_id: subscription.metadata.invite_code_id?.trim() || null,
    canceled_at,
    product: resolveStripeProductKey(subscription),
  });

  // Paid renewals / first charge: keep Admin → Testers program window in sync
  // with Stripe so "ends" does not lag behind an active subscription.
  if (
    (status === "active" || status === "trialing") &&
    current_period_end
  ) {
    try {
      const { extendBetaProgramFromStripePeriod } = await import(
        "@/lib/billing/sync-tester-complimentary-seat"
      );
      await extendBetaProgramFromStripePeriod({
        userId,
        currentPeriodEnd: current_period_end,
      });
    } catch (err) {
      console.warn("[billing] extend beta program from Stripe failed", err);
    }
  }

  return userId;
}

async function maybeRedeemInvite(subscription: Stripe.Subscription, userId: string): Promise<void> {
  const inviteCodeId = subscription.metadata.invite_code_id?.trim();
  if (!inviteCodeId) return;
  if (subscription.status !== "active" && subscription.status !== "trialing") return;
  try {
    await redeemInviteCode(inviteCodeId, userId);
  } catch {
    // already redeemed
  }
}

async function findStripeSubscriptionForUser(params: {
  userId: string;
  email?: string | null;
  subscriptionIdHint?: string | null;
}): Promise<Stripe.Subscription | null> {
  const stripe = await stripeClient();
  const existing = await fetchUserSubscription(params.userId);

  const hint = params.subscriptionIdHint?.trim() || existing?.stripe_subscription_id?.trim();
  if (hint) {
    try {
      const sub = await stripe.subscriptions.retrieve(hint);
      if (ACTIVEISH.includes(sub.status) || sub.status === "incomplete") return sub;
    } catch {
      // stale id after DB restore
    }
  }

  const customerIds = await findStripeCustomersForUser({
    stripe,
    userId: params.userId,
    email: params.email,
    knownCustomerId: existing?.stripe_customer_id,
  });

  const candidates: Stripe.Subscription[] = [];
  for (const customerId of customerIds) {
    const subs = await listSubscriptionsForCustomer(stripe, customerId);
    candidates.push(...subs);
  }

  const preferred = pickPreferredStripeSubscription(
    candidates.filter((s) => ACTIVEISH.includes(s.status) || s.status === "incomplete")
  );
  return preferred;
}

/**
 * Pull the user's Stripe subscription and rewrite user_subscriptions.
 * Used after DB migration, on billing/status, and from admin repair tools.
 */
export async function reconcileUserSubscriptionFromStripe(params: {
  userId: string;
  email?: string | null;
  subscriptionId?: string | null;
}): Promise<ReconcileResult> {
  if (!(await stripeConfigured())) {
    return {
      synced: false,
      active: false,
      status: null,
      product: null,
      subscription_id: null,
      reason: "stripe_not_configured",
    };
  }

  const existing = await fetchUserSubscription(params.userId);
  const subscription = await findStripeSubscriptionForUser({
    userId: params.userId,
    email: params.email,
    subscriptionIdHint: params.subscriptionId,
  });

  if (!subscription) {
    const status = existing?.status ?? null;
    const active =
      status === "active" || status === "trialing"
        ? Boolean(existing?.stripe_subscription_id || existing?.current_period_end)
        : false;
    return {
      synced: false,
      active,
      status,
      product: existing?.product ?? null,
      subscription_id: existing?.stripe_subscription_id ?? null,
      reason: "no_stripe_subscription",
    };
  }

  const userId = await applyStripeSubscriptionMirror(subscription, params.userId);
  if (!userId) {
    return {
      synced: false,
      active: false,
      status: mapStripeSubscriptionStatus(subscription.status),
      product: resolveStripeProductKey(subscription),
      subscription_id: subscription.id,
      reason: "user_unresolved",
    };
  }

  await maybeRedeemInvite(subscription, userId);

  const status = mapStripeSubscriptionStatus(subscription.status);
  const active = status === "active" || status === "trialing";
  return {
    synced: true,
    active,
    status,
    product: resolveStripeProductKey(subscription),
    subscription_id: subscription.id,
  };
}

export type BulkReconcileRow = {
  user_id: string;
  email: string | null;
  synced: boolean;
  active: boolean;
  subscription_id: string | null;
  reason?: string;
};

/** Admin / ops: walk active Stripe subscriptions and repair DB mirrors. */
export async function reconcileAllActiveStripeSubscriptions(options?: {
  limit?: number;
}): Promise<BulkReconcileRow[]> {
  if (!(await stripeConfigured())) return [];

  const stripe = await stripeClient();
  const cap = Math.min(Math.max(options?.limit ?? 500, 1), 2000);
  const rows: BulkReconcileRow[] = [];
  let startingAfter: string | undefined;

  while (rows.length < cap) {
    const page: Stripe.ApiList<Stripe.Subscription> = await stripe.subscriptions.list({
      status: "active",
      limit: Math.min(100, cap - rows.length),
      starting_after: startingAfter,
      expand: ["data.customer"],
    });

    for (const subscription of page.data) {
      const customer =
        subscription.customer && typeof subscription.customer === "object"
          ? (subscription.customer as Stripe.Customer)
          : null;
      const email = customer?.email?.trim().toLowerCase() || null;

      let userId = await resolveUserIdForStripeSubscription(subscription);
      if (!userId && email) {
        userId = await findAuthUserIdByEmail(email);
      }
      if (!userId) {
        rows.push({
          user_id: "",
          email,
          synced: false,
          active: true,
          subscription_id: subscription.id,
          reason: "user_unresolved",
        });
        continue;
      }

      await applyStripeSubscriptionMirror(subscription, userId);
      await maybeRedeemInvite(subscription, userId);
      rows.push({
        user_id: userId,
        email,
        synced: true,
        active: true,
        subscription_id: subscription.id,
      });
    }

    if (!page.has_more || !page.data.length) break;
    startingAfter = page.data[page.data.length - 1]?.id;
  }

  // Trialing first-month-free seats
  startingAfter = undefined;
  while (rows.length < cap) {
    const page: Stripe.ApiList<Stripe.Subscription> = await stripe.subscriptions.list({
      status: "trialing",
      limit: Math.min(100, cap - rows.length),
      starting_after: startingAfter,
      expand: ["data.customer"],
    });
    if (!page.data.length) break;

    for (const subscription of page.data) {
      if (rows.some((r) => r.subscription_id === subscription.id)) continue;
      const customer =
        subscription.customer && typeof subscription.customer === "object"
          ? (subscription.customer as Stripe.Customer)
          : null;
      const email = customer?.email?.trim().toLowerCase() || null;

      let userId = await resolveUserIdForStripeSubscription(subscription);
      if (!userId && email) {
        userId = await findAuthUserIdByEmail(email);
      }
      if (!userId) {
        rows.push({
          user_id: "",
          email,
          synced: false,
          active: true,
          subscription_id: subscription.id,
          reason: "user_unresolved",
        });
        continue;
      }

      await applyStripeSubscriptionMirror(subscription, userId);
      await maybeRedeemInvite(subscription, userId);
      rows.push({
        user_id: userId,
        email,
        synced: true,
        active: true,
        subscription_id: subscription.id,
      });
    }

    if (!page.has_more) break;
    startingAfter = page.data[page.data.length - 1]?.id;
  }

  return rows;
}
