import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { assertBillingEnvForGosCheckout } from "@/lib/billing/checkout-guards";
import { createGosCoreCheckoutSession } from "@/lib/billing/stripe";

/**
 * GET /gos/start
 * Individual GOS + Teams Core get-started: account if needed, then GOS Core checkout.
 * Not waitlist. Not invite-required beta program.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const nextPath = "/gos/start";

  const user = await getCurrentUser();
  if (!user?.email) {
    return NextResponse.redirect(new URL(`/begin?next=${encodeURIComponent(nextPath)}`, url.origin));
  }

  const billingEnv = assertBillingEnvForGosCheckout();
  if (!billingEnv.ok) {
    return NextResponse.redirect(
      new URL("/account/plan?product=gos&billing=unavailable", url.origin),
    );
  }

  try {
    const { url: checkoutUrl } = await createGosCoreCheckoutSession({
      userId: user.id,
      email: user.email,
      uiMode: "hosted",
    });
    if (checkoutUrl) {
      return NextResponse.redirect(checkoutUrl);
    }
  } catch (err) {
    console.error("[gos/start]", err instanceof Error ? err.message : err);
  }

  return NextResponse.redirect(new URL("/account/plan?product=gos", url.origin));
}
