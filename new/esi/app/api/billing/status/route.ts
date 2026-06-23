import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { fetchUserSubscription } from "@/lib/db/subscriptions";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const row = await fetchUserSubscription(user.id);
  return jsonOk(request, {
    subscription: subscriptionSummaryFromRow(row),
    stripe_customer_id: row?.stripe_customer_id ?? null,
  });
}
