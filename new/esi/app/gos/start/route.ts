import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { assertBillingEnvForGosCheckout } from "@/lib/billing/checkout-guards";
import { buildCheckoutPath } from "@/lib/pricing/tiers";

/**
 * GET /gos/start
 * Individual GOS get-started: account if needed, then same checkout UI as Beta Test
 * (fee breakdown + Payment Element) with GOS pricing. No invite code required.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const checkoutPath = buildCheckoutPath({ product: "gos", cycle: "monthly" });

  const user = await getCurrentUser();
  if (!user?.email) {
    return NextResponse.redirect(
      new URL(`/begin?next=${encodeURIComponent(checkoutPath)}`, url.origin)
    );
  }

  const billingEnv = assertBillingEnvForGosCheckout();
  if (!billingEnv.ok) {
    return NextResponse.redirect(
      new URL("/account/plan?product=gos&billing=unavailable", url.origin)
    );
  }

  return NextResponse.redirect(new URL(checkoutPath, url.origin));
}
