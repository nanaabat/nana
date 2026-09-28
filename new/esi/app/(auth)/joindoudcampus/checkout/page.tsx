import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import {
  DOUD_CAMPUS_ACCOUNT_PATH,
  DOUD_CAMPUS_PRICING_PATH,
  doudCampusPlan,
} from "@/lib/doud-campus/program";
import { createDoudCampusStudentCheckout } from "@/lib/doud-campus/student-checkout";
import { attachDoudCampusUser, getDoudCampusSignupByEmail } from "@/lib/db/doud-campus-signups";
import "@/app/doud-campus.css";

export const metadata: Metadata = {
  title: "Doud Campus checkout",
  robots: { index: false, follow: false },
};

function checkoutMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (
    message === "stripe_not_configured" ||
    message === "stripe_key_invalid" ||
    message === "stripe_mode_mismatch" ||
    message === "stripe_test_keys_on_production"
  ) {
    return "Payment is not available right now.";
  }
  return "Could not start the Stripe charge. Try again.";
}

export default async function DoudCampusCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const user = await getCurrentUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!user || !email) redirect(DOUD_CAMPUS_ACCOUNT_PATH);
  if (!(await doudCampusSurfaceOpen(email))) notFound();

  const params = await searchParams;
  const plan = doudCampusPlan(params.plan);
  if (!plan) redirect(DOUD_CAMPUS_PRICING_PATH);

  const signup = await getDoudCampusSignupByEmail(email);
  if (signup && !signup.userId) {
    await attachDoudCampusUser(email, user.id);
  }

  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") || headerList.get("host") || "";
  const proto = headerList.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const origin = host ? `${proto}://${host}` : undefined;

  let url: string | null = null;
  let error: string | null = null;
  try {
    const session = await createDoudCampusStudentCheckout({
      userId: user.id,
      email,
      plan: plan.id,
      origin,
    });
    url = session.url;
  } catch (caught) {
    console.error("[doud-campus/checkout]", caught instanceof Error ? caught.message : caught);
    error = checkoutMessage(caught);
  }

  if (url) redirect(url);

  return (
    <CareersShell variant="campus">
      <section className="esi-doud-campus-step" aria-labelledby="campus-checkout-title">
        <p className="esi-doud-campus__kicker">Doud Campus</p>
        <h1 id="campus-checkout-title" className="esi-doud-campus-step__title">
          {plan.title}
        </h1>
        <p className="esi-doud-campus__note" role="alert">
          {error}
        </p>
        <p>
          <a className="esi-doud-campus__doud" href={`${DOUD_CAMPUS_PRICING_PATH}`}>
            Back to the charges
          </a>
        </p>
      </section>
    </CareersShell>
  );
}
