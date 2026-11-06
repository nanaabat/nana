import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminDoudCampusGroups } from "@/components/admin/AdminDoudCampusGroups";
import { AdminDoudCampusWaive } from "@/components/admin/AdminDoudCampusWaive";
import { AdminDoudCampusUsage } from "@/components/admin/AdminDoudCampusUsage";
import { MarkCampusOpening } from "@/components/doud-campus/MarkCampusOpening";
import { DoudCampusWelcome } from "@/components/doud-campus/DoudCampusWelcome";
import { isCurrentUserAdmin } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import {
  doudCampusExperienceOpen,
  doudCampusSurfaceOpen,
  userPaidDoudCampus,
} from "@/lib/doud-campus/access";
import { DOUD_CAMPUS_PRICING_PATH } from "@/lib/doud-campus/program";
import { resolveDoudCampusSignupForUser } from "@/lib/doud-campus/resolve-signup";
import { DOUD_CAMPUS_TAB_TITLE } from "@/lib/doud-campus/welcome-copy";
import { fetchDoudCampusUsage } from "@/lib/db/doud-campus-usage";
import { DOUDS_LOUNGE_PATH } from "@/lib/workspace/nav";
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
  const isAdmin = await isCurrentUserAdmin();
  if (!doudCampusExperienceOpen(await doudCampusSurfaceOpen(email), isAdmin)) notFound();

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

  const member = await userPaidDoudCampus(user.id);
  const paid = isAdmin || member;
  const notice =
    params.checkout === "success"
      ? "Payment received. Student Beta access is active for this period."
      : params.checkout === "canceled"
        ? "Payment was not completed. You can choose Doud again when you are ready."
        : null;

  const douds = isAdmin ? await fetchDoudCampusUsage().catch(() => null) : null;

  return (
    <>
      {member ? <MarkCampusOpening /> : null}
      <DoudCampusWelcome
        notice={notice}
        planHref={paid ? null : DOUD_CAMPUS_PRICING_PATH}
        chainHref={paid ? DOUDS_LOUNGE_PATH : "#make-something-possible"}
        chainLabel={paid ? "Douds Lounge" : undefined}
      />
      {douds ? (
        <div className="esi-admin">
          <AdminDoudCampusUsage data={douds} />
          <AdminDoudCampusWaive />
          <AdminDoudCampusGroups />
        </div>
      ) : null}
    </>
  );
}
