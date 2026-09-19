import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { maybeReconcileUserSubscriptionFromStripe } from "@/lib/billing/reconcile-stripe-subscriptions";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { fetchUserSubscription } from "@/lib/db/subscriptions";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  await maybeReconcileUserSubscriptionFromStripe({
    userId: user.id,
    email: user.email,
    force: true,
  });
  // Also heal waived seats from an open beta program window.
  await resolvePlanForUser(user.id, user.email);
  const row = await fetchUserSubscription(user.id);

  return jsonOk(request, {
    subscription: subscriptionSummaryFromRow(row),
    stripe_customer_id: row?.stripe_customer_id ?? null,
    product: row?.product ?? null,
  });
}
