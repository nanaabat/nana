import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isSubscriptionRowActive, subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { reconcileUserSubscriptionFromStripe } from "@/lib/billing/reconcile-stripe-subscriptions";
import { fetchUserSubscription } from "@/lib/db/subscriptions";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  let row = await fetchUserSubscription(user.id);
  const needsRepair =
    !row ||
    (!isSubscriptionRowActive(row) &&
      Boolean(row?.stripe_customer_id || row?.stripe_subscription_id));

  if (needsRepair) {
    try {
      await reconcileUserSubscriptionFromStripe({
        userId: user.id,
        email: user.email,
      });
      row = await fetchUserSubscription(user.id);
    } catch (err) {
      console.warn("[billing/status] reconcile failed", err);
    }
  }

  return jsonOk(request, {
    subscription: subscriptionSummaryFromRow(row),
    stripe_customer_id: row?.stripe_customer_id ?? null,
    product: row?.product ?? null,
  });
}
