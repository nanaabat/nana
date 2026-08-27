import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { fulfillUserPaidSubscription } from "@/lib/billing/stripe";

/**
 * Client-side fulfillment after Payment Element / Checkout success.
 * Idempotent with Stripe webhooks: pulls the latest subscription from Stripe
 * and syncs user_subscriptions + invite redeem so beta unlocks without waiting
 * solely on webhook delivery.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user?.id) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in first" });
  }

  let body: { subscription_id?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const result = await fulfillUserPaidSubscription({
      userId: user.id,
      subscriptionId: body.subscription_id?.trim() || null,
      email: user.email,
    });
    return jsonOk(request, result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "fulfill_failed";
    console.error("[billing/fulfill]", msg, err);
    return jsonError(request, 502, {
      code: "fulfill_failed",
      message: "Could not confirm payment yet. Wait a moment and refresh.",
    });
  }
}
