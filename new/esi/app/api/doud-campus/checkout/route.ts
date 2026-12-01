import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { doudCampusCollectPayment } from "@/lib/doud-campus/cohort-terms";
import { doudCampusCheckoutPlan, doudCampusFreeAtCheckout } from "@/lib/doud-campus/program";
import { resolveDoudCampusSignupForUser } from "@/lib/doud-campus/resolve-signup";
import { createDoudCampusSubscriptionIntent } from "@/lib/doud-campus/student-checkout";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!user || !email) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  if (!(await doudCampusSurfaceOpen(email))) {
    return NextResponse.json({ error: "Doud Campus is not open yet." }, { status: 404 });
  }

  const signup = await resolveDoudCampusSignupForUser({ id: user.id, email });
  if (!signup) {
    return NextResponse.json({ error: "Finish Join Campus first." }, { status: 403 });
  }

  let planId = "";
  try {
    const body = (await request.json()) as { plan?: string };
    planId = typeof body?.plan === "string" ? body.plan : "";
  } catch {
    planId = "";
  }
  const plan = doudCampusCheckoutPlan(planId);
  if (!plan) {
    return NextResponse.json({ error: "Pick a student plan first." }, { status: 400 });
  }
  if (!doudCampusCollectPayment()) {
    return NextResponse.json(
      { error: "No payment now. We'll confirm before anything is charged." },
      { status: 403 },
    );
  }

  try {
    const intent = await createDoudCampusSubscriptionIntent({
      userId: user.id,
      email,
      planId: plan.id,
      firstMonthFree: doudCampusFreeAtCheckout(Boolean(signup.firstMonthWaivedAt)),
    });
    if (intent.amountCents !== plan.cents) {
      throw new Error("campus_amount_mismatch");
    }
    return NextResponse.json({
      client_secret: intent.clientSecret,
      subscription_id: intent.subscriptionId,
      amount_cents: intent.amountCents,
      amount_usd: intent.amountUsd,
      collection_mode: intent.collectionMode,
      product: "doud-campus",
      plan: plan.id,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    console.error("[doud-campus/checkout]", message);
    if (message === "campus_already_open") {
      return NextResponse.json(
        { error: "This account already has Doud Campus access. No payment is due." },
        { status: 409 },
      );
    }
    if (message === "stripe_not_configured") {
      return NextResponse.json({ error: "Payment is not available right now." }, { status: 503 });
    }
    return NextResponse.json({ error: "Could not start payment. Try again." }, { status: 500 });
  }
}
