import { jsonOk } from "@/lib/api/http-error";
import { inspectInviteCode, inviteCohortMatchesProduct } from "@/lib/db/invite-codes";
import { getIndividualPlan, isIndividualPlanId } from "@/lib/pricing/individual-plans";
import { getTeamsPlan, isTeamsPlanId } from "@/lib/pricing/teams-plans";
import {
  checkoutProductRequiresInvite,
  normalizeCheckoutProduct,
  parseCheckoutProduct,
} from "@/lib/pricing/checkout-product";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code")?.trim() ?? "";
  const product = normalizeCheckoutProduct(parseCheckoutProduct(url.searchParams.get("product")));

  if (!code) {
    return jsonOk(request, { valid: false, reason: "missing" });
  }

  const inspection = await inspectInviteCode(code);

  if (!inspection.ok) {
    return jsonOk(request, {
      valid: false,
      reason: inspection.reason,
    });
  }

  if (
    checkoutProductRequiresInvite(product) &&
    inspection.source === "db"
  ) {
    if (isIndividualPlanId(product)) {
      const plan = getIndividualPlan(product);
      if (
        plan.inviteCohort &&
        !inviteCohortMatchesProduct(inspection.invite.cohort_id, plan.inviteCohort)
      ) {
        return jsonOk(request, { valid: false, reason: "wrong_tier" });
      }
    }
    if (isTeamsPlanId(product)) {
      const plan = getTeamsPlan(product);
      if (!inviteCohortMatchesProduct(inspection.invite.cohort_id, plan.inviteCohort)) {
        return jsonOk(request, { valid: false, reason: "wrong_tier" });
      }
    }
  }

  const firstMonthFree =
    inspection.source === "db" && Boolean(inspection.invite.first_month_free);

  return jsonOk(request, {
    valid: true,
    complimentary: inspection.complimentary,
    reusable: inspection.reusable,
    first_month_free: firstMonthFree,
    product,
  });
}
