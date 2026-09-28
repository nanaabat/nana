import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { resolveDoudCampusSignupForUser } from "@/lib/doud-campus/resolve-signup";
import {
  DOUD_CAMPUS_TAB_TITLE,
  DOUD_CAMPUS_WELCOME_BREAKS,
  DOUD_CAMPUS_WELCOME_CHAIN,
  DOUD_CAMPUS_WELCOME_DEFINE,
  DOUD_CAMPUS_WELCOME_START,
  DOUD_CAMPUS_WELCOME_SUNDAY,
} from "@/lib/doud-campus/welcome-copy";
import "@/app/doud-campus.css";

export const metadata: Metadata = {
  title: { absolute: DOUD_CAMPUS_TAB_TITLE },
  robots: { index: false, follow: false },
};

export default async function DoudCampusPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const user = await getCurrentUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!user || !email) notFound();
  if (!(await doudCampusSurfaceOpen(email))) notFound();

  const params = await searchParams;
  await resolveDoudCampusSignupForUser({ id: user.id, email });
  if (params.checkout === "success") {
    try {
      const { fulfillUserPaidSubscription } = await import("@/lib/billing/stripe");
      await fulfillUserPaidSubscription({ userId: user.id, email });
    } catch {
      // The Stripe webhook can still record the payment.
    }
  }

  return (
    <main className="esi-doud-campus esi-doud-campus--dash">
      <h1 className="esi-doud-campus__title">{DOUD_CAMPUS_TAB_TITLE}</h1>
      <p className="esi-doud-campus__define">{DOUD_CAMPUS_WELCOME_DEFINE}</p>
      <p className="esi-doud-campus__line">{DOUD_CAMPUS_WELCOME_SUNDAY}</p>
      <p className="esi-doud-campus__line">{DOUD_CAMPUS_WELCOME_CHAIN}</p>
      <ul className="esi-doud-campus__lines">
        {DOUD_CAMPUS_WELCOME_BREAKS.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="esi-doud-campus__line">{DOUD_CAMPUS_WELCOME_START}</p>
    </main>
  );
}
