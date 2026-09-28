import { applyStripeSubscriptionMirror } from "@/lib/billing/reconcile-stripe-subscriptions";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import {
  fetchUserSubscription,
  fetchUserSubscriptionAdmin,
  upsertUserSubscription,
} from "@/lib/db/subscriptions";

export type CancelSubscriptionResult =
  | { ok: true; state: "scheduled" | "ended" | "already_scheduled" | "resumed"; accessUntil: string | null }
  | { ok: false; code: string; message: string };

function accessUntilIso(unix: number | null | undefined): string | null {
  if (!unix) return null;
  return new Date(unix * 1000).toISOString();
}

async function track(userId: string, state: string, atPeriodEnd: boolean): Promise<void> {
  try {
    await insertAnalyticsEventAdmin({
      user_id: userId,
      event: state === "resumed" ? "billing.subscription_resumed" : "billing.subscription_canceled",
      props: { at_period_end: atPeriodEnd },
      subscription_status: state === "ended" ? "canceled" : "active",
    });
  } catch (err) {
    console.warn("[billing] cancel analytics failed", err);
  }
}

export async function cancelOrResumeUserSubscription(input: {
  userId: string;
  action: "cancel" | "resume";
}): Promise<CancelSubscriptionResult> {
  const row =
    (await fetchUserSubscriptionAdmin(input.userId)) ??
    (await fetchUserSubscription(input.userId));
  if (!row || (row.status !== "active" && row.status !== "trialing" && row.status !== "past_due" && row.status !== "unpaid")) {
    if (row?.status === "canceled" && input.action === "cancel") {
      return { ok: true, state: "ended", accessUntil: row.current_period_end };
    }
    return { ok: false, code: "no_subscription", message: "No active plan to cancel." };
  }

  if (!row.stripe_subscription_id) {
    if (input.action === "resume") {
      return { ok: false, code: "cannot_resume", message: "This seat cannot be resumed here." };
    }
    await upsertUserSubscription({
      user_id: row.user_id,
      stripe_customer_id: row.stripe_customer_id,
      stripe_subscription_id: null,
      status: "canceled",
      current_period_end: row.current_period_end,
      invite_code_id: row.invite_code_id,
      canceled_at: new Date().toISOString(),
      product: row.product,
    });
    await track(input.userId, "ended", false);
    return { ok: true, state: "ended", accessUntil: null };
  }

  if (!isStripeConfigured()) {
    return { ok: false, code: "stripe_not_configured", message: "Billing is not configured yet." };
  }

  const stripe = getStripe();
  try {
    const current = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
    if (current.status === "canceled") {
      await applyStripeSubscriptionMirror(current, input.userId);
      return { ok: true, state: "ended", accessUntil: accessUntilIso(current.current_period_end) };
    }

    if (input.action === "resume") {
      if (!current.cancel_at_period_end && !current.cancel_at) {
        return { ok: true, state: "resumed", accessUntil: accessUntilIso(current.current_period_end) };
      }
      const updated = await stripe.subscriptions.update(current.id, { cancel_at_period_end: false });
      await applyStripeSubscriptionMirror(updated, input.userId);
      await track(input.userId, "resumed", false);
      return { ok: true, state: "resumed", accessUntil: accessUntilIso(updated.current_period_end) };
    }

    if (current.cancel_at_period_end) {
      return {
        ok: true,
        state: "already_scheduled",
        accessUntil: accessUntilIso(current.current_period_end),
      };
    }

    if (current.status === "incomplete" || current.status === "incomplete_expired") {
      const updated = await stripe.subscriptions.cancel(current.id);
      await applyStripeSubscriptionMirror(updated, input.userId);
      await track(input.userId, "ended", false);
      return { ok: true, state: "ended", accessUntil: null };
    }

    const updated = await stripe.subscriptions.update(current.id, { cancel_at_period_end: true });
    await applyStripeSubscriptionMirror(updated, input.userId);
    await track(input.userId, "scheduled", true);
    return {
      ok: true,
      state: "scheduled",
      accessUntil: accessUntilIso(updated.current_period_end ?? updated.cancel_at),
    };
  } catch (err) {
    console.warn("[billing] cancel failed", err);
    return { ok: false, code: "cancel_failed", message: "Could not cancel this plan. Try again." };
  }
}
