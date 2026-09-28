import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { getCurrentUser } from "@/lib/auth/session";
import { assertBillingEnvForCheckout, assertCheckoutRateLimit } from "@/lib/billing/checkout-guards";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { doudCampusPlan, type DoudCampusPlanId } from "@/lib/doud-campus/program";
import {
  createDoudCampusStudentCheckout,
  createDoudCampusStudentIntent,
} from "@/lib/doud-campus/student-checkout";
import { attachDoudCampusUser, getDoudCampusSignupByEmail } from "@/lib/db/doud-campus-signups";

export const dynamic = "force-dynamic";

function checkoutError(error: unknown): { message: string; status: number } {
  const message = error instanceof Error ? error.message : "";
  if (
    message === "stripe_not_configured" ||
    message === "stripe_key_invalid" ||
    message === "stripe_mode_mismatch" ||
    message === "stripe_test_keys_on_production"
  ) {
    return { message: "Payment is not available right now.", status: 503 };
  }
  if (message === "invalid_campus_plan") {
    return { message: "Pick a campus charge first.", status: 400 };
  }
  if (message === "subscription_missing_client_secret" || message === "checkout_session_missing_url") {
    return { message: "Could not start the Stripe charge. Try again.", status: 500 };
  }
  return { message: "Could not start the Stripe charge. Try again.", status: 500 };
}

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!user || !email) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  if (!(await doudCampusSurfaceOpen(email))) {
    return NextResponse.json({ error: "Doud Campus is not open yet." }, { status: 404 });
  }

  const billing = assertBillingEnvForCheckout();
  if (!billing.ok) {
    return NextResponse.json({ error: billing.message }, { status: 503 });
  }

  try {
    assertCheckoutRateLimit({ request, userId: user.id });
  } catch {
    return NextResponse.json({ error: "Too many checkout attempts. Wait a minute and try again." }, { status: 429 });
  }

  const signup = await getDoudCampusSignupByEmail(email);
  if (signup && !signup.userId) {
    await attachDoudCampusUser(email, user.id);
  }

  let uiMode: "elements" | "hosted" = "elements";
  let planId: DoudCampusPlanId = "month";
  try {
    const body = (await request.json()) as { ui_mode?: string; plan?: string };
    if (body?.ui_mode === "hosted") uiMode = "hosted";
    if (body?.plan) {
      const plan = doudCampusPlan(body.plan);
      if (!plan) {
        return NextResponse.json({ error: "Pick a campus charge first." }, { status: 400 });
      }
      planId = plan.id;
    }
  } catch {
    uiMode = "elements";
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const proto = request.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const origin = host ? `${proto}://${host}` : undefined;

  try {
    if (uiMode === "hosted") {
      const session = await createDoudCampusStudentCheckout({
        userId: user.id,
        email,
        plan: planId,
        origin,
      });
      return NextResponse.json({ url: session.url });
    }
    const intent = await createDoudCampusStudentIntent({ userId: user.id, email, plan: planId });
    return NextResponse.json({
      client_secret: intent.clientSecret,
      subscription_id: intent.subscriptionId,
      amount_usd: intent.amountUsd,
    });
  } catch (error) {
    console.error("[doud-campus/checkout]", error instanceof Error ? error.message : error);
    const mapped = checkoutError(error);
    return NextResponse.json({ error: mapped.message }, { status: mapped.status });
  }
}
