import type Stripe from "stripe";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import { fetchSubscriptionsByUserIds } from "@/lib/db/subscriptions";
import { listDoudCampusSignups } from "@/lib/db/doud-campus-signups";
import { DOUD_CAMPUS_STRIPE_PRODUCT, isDoudCampusStudentProduct } from "@/lib/doud-campus/program";
import { isDoudCampusBillingDelayed } from "@/lib/doud-campus/billing-delay";

function isCampusStripeSubscription(sub: Stripe.Subscription): boolean {
  const meta = sub.metadata ?? {};
  const product = (meta.esi_product || meta.product || "").trim();
  return product === DOUD_CAMPUS_STRIPE_PRODUCT || isDoudCampusStudentProduct(product);
}

/** Keep trialing/active campus subs from generating invoices until billing is enabled. */
export async function applyDoudCampusBillingDelayToSubscription(
  subscriptionId: string,
): Promise<{ ok: true; already: boolean } | { ok: false; reason: string }> {
  if (!isDoudCampusBillingDelayed()) {
    return { ok: false, reason: "billing_enabled" };
  }
  if (!isStripeConfigured()) return { ok: false, reason: "stripe_not_configured" };

  const stripe = getStripe();
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  if (!isCampusStripeSubscription(sub)) {
    return { ok: false, reason: "not_campus" };
  }
  if (sub.pause_collection?.behavior === "void") {
    return { ok: true, already: true };
  }

  await stripe.subscriptions.update(subscriptionId, {
    pause_collection: { behavior: "void" },
    metadata: {
      ...sub.metadata,
      esi_billing_delayed: "1",
    },
  });
  return { ok: true, already: false };
}

export type PauseCampusBillingReport = {
  signupCount: number;
  subscriptionIds: string[];
  paused: number;
  alreadyPaused: number;
  skipped: number;
  errors: { subscriptionId: string; message: string }[];
};

/** Pause Stripe for every campus signup that has a subscription id (all 8+ seats). */
/** Webhook safety net: re-apply pause if a campus sub becomes active while billing is still off. */
export async function ensureDoudCampusBillingDelayFromStripeSubscription(
  subscription: Stripe.Subscription,
): Promise<void> {
  if (!isCampusStripeSubscription(subscription)) return;
  await applyDoudCampusBillingDelayToSubscription(subscription.id).catch((err) => {
    console.error("[doud-campus/billing-delay] webhook pause failed:", err);
  });
}

export async function pauseAllDoudCampusStripeSubscriptions(): Promise<PauseCampusBillingReport> {
  const signups = await listDoudCampusSignups();
  const userIds = signups.map((row) => row.userId).filter(Boolean) as string[];
  const subsByUser = await fetchSubscriptionsByUserIds(userIds);

  const subscriptionIds = new Set<string>();
  for (const row of subsByUser.values()) {
    if (!isDoudCampusStudentProduct(row.product)) continue;
    const id = row.stripe_subscription_id?.trim();
    if (id) subscriptionIds.add(id);
  }

  const report: PauseCampusBillingReport = {
    signupCount: signups.length,
    subscriptionIds: [...subscriptionIds],
    paused: 0,
    alreadyPaused: 0,
    skipped: 0,
    errors: [],
  };

  if (!isDoudCampusBillingDelayed()) {
    report.skipped = subscriptionIds.size;
    return report;
  }

  for (const subscriptionId of subscriptionIds) {
    try {
      const result = await applyDoudCampusBillingDelayToSubscription(subscriptionId);
      if (!result.ok) {
        report.skipped += 1;
        if (result.reason !== "billing_enabled" && result.reason !== "not_campus") {
          report.errors.push({ subscriptionId, message: result.reason });
        }
        continue;
      }
      if (result.already) report.alreadyPaused += 1;
      else report.paused += 1;
    } catch (err) {
      report.errors.push({
        subscriptionId,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return report;
}
