import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { fetchUserSubscriptionAdmin } from "@/lib/db/subscriptions";
import { assertPaidTeamsProduct, clampPaidSeats } from "@/lib/teams/enterprise";
import { resolveStripeProductKey } from "@/lib/billing/reconcile-stripe-subscriptions";
import type Stripe from "stripe";

export type PaidTeamInvoice = {
  plan: string;
  seats: number;
  subscriptionId: string | null;
};

export async function readPaidTeamInvoice(userId: string): Promise<
  | { ok: true; invoice: PaidTeamInvoice }
  | { ok: false; message: string }
> {
  const row = await fetchUserSubscriptionAdmin(userId);
  const gate = assertPaidTeamsProduct({ product: row?.product, status: row?.status });
  if (!gate.ok || !row) return { ok: false, message: gate.ok ? "A paid team plan is required before opening a team." : gate.message };
  let seats = 1;
  const subscriptionId = row.stripe_subscription_id;
  if (subscriptionId && isStripeConfigured()) {
    const stripe = getStripe();
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    seats = clampPaidSeats(subscription.items?.data?.[0]?.quantity ?? 1);
  }
  return { ok: true, invoice: { plan: gate.plan, seats, subscriptionId } };
}

export async function updatePaidTeamQuantity(input: {
  subscriptionId: string;
  seats: number;
}): Promise<number> {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured.");
  const seats = clampPaidSeats(input.seats);
  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(input.subscriptionId);
  const item = subscription.items?.data?.[0];
  if (!item) throw new Error("The team invoice has no seat line.");
  const updated = await stripe.subscriptions.update(input.subscriptionId, {
    items: [{ id: item.id, quantity: seats }],
    proration_behavior: "create_prorations",
    metadata: {
      seats: String(seats),
      includes_doud: "1",
      storage_gb_per_seat: "50",
      geometry_builds_per_seat: "500",
    },
  });
  return clampPaidSeats(updated.items?.data?.[0]?.quantity ?? seats);
}

export async function mirrorSeatsFromStripeSubscription(subscription: Stripe.Subscription): Promise<void> {
  const product = resolveStripeProductKey(subscription);
  const gate = assertPaidTeamsProduct({ product, status: subscription.status });
  if (!gate.ok) return;
  const seats = clampPaidSeats(subscription.items?.data?.[0]?.quantity ?? 1);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin
    .from("customer_teams")
    .update({ seat_count: seats })
    .eq("stripe_subscription_id", subscription.id);
  await admin
    .from("customer_enterprises")
    .update({ seat_count: seats })
    .eq("stripe_subscription_id", subscription.id);
}
