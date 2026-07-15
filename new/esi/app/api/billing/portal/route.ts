import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { createCustomerPortalSession, isStripeConfigured } from "@/lib/billing/stripe";
import { fetchUserSubscription } from "@/lib/db/subscriptions";

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  if (!isStripeConfigured()) {
    return jsonError(request, 503, {
      code: "stripe_not_configured",
      message: "Billing is not configured yet",
    });
  }

  const sub = await fetchUserSubscription(user.id);
  if (!sub?.stripe_customer_id) {
    return jsonError(request, 400, {
      code: "no_customer",
      message: "No billing account found. Subscribe first.",
    });
  }

  try {
    const { url } = await createCustomerPortalSession({
      stripeCustomerId: sub.stripe_customer_id,
    });
    return jsonOk(request, { url });
  } catch {
    return jsonError(request, 500, {
      code: "portal_failed",
      message: "Could not open billing portal",
    });
  }
}
