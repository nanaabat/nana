import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { isDoudCampusBillingDelayed } from "@/lib/doud-campus/billing-delay";
import { pauseAllDoudCampusStripeSubscriptions } from "@/lib/doud-campus/stripe-billing-pause";

/** Staff: pause Stripe collection for every Doud Campus subscription (existing signups). */
export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Staff only" });
  }

  if (!isDoudCampusBillingDelayed()) {
    return jsonError(request, 409, {
      code: "billing_enabled",
      message:
        "ESI_DOUD_CAMPUS_BILLING_ENABLED is true. Turn it off before pausing, or use Stripe to manage charges.",
    });
  }

  const report = await pauseAllDoudCampusStripeSubscriptions();
  return jsonOk(request, {
    ok: true,
    billing_delayed: true,
    report,
    message: `Paused ${report.paused} campus subscription(s). Already paused: ${report.alreadyPaused}.`,
  });
}
