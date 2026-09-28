import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoudCampusWelcome } from "@/components/doud-campus/DoudCampusWelcome";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen, userPaidDoudCampus } from "@/lib/doud-campus/access";
import { DOUD_CAMPUS_PRICING_PATH } from "@/lib/doud-campus/program";
import { resolveDoudCampusSignupForUser } from "@/lib/doud-campus/resolve-signup";
import { DOUD_CAMPUS_TAB_TITLE } from "@/lib/doud-campus/welcome-copy";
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

  const paid = await userPaidDoudCampus(user.id);
  const notice =
    params.checkout === "success"
      ? "Payment received. Student Beta access is active for this period."
      : params.checkout === "canceled"
        ? "Payment was not completed. You can choose Doud again when you are ready."
        : null;

  return (
    <DoudCampusWelcome notice={notice} planHref={paid ? null : DOUD_CAMPUS_PRICING_PATH} />
  );
}
