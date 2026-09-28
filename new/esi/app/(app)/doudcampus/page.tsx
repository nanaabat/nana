import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoudCampusMissing, DoudCampusPayButton } from "@/components/doud-campus/DoudCampusHome";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen, userPaidDoudCampus } from "@/lib/doud-campus/access";
import { labelForLevel, labelForSlot, labelForTime, labelForDayPair } from "@/lib/doud-campus/program";
import { schoolById } from "@/lib/doud-campus/schools";
import {
  attachDoudCampusUser,
  getDoudCampusSignupByEmail,
} from "@/lib/db/doud-campus-signups";
import "@/app/doud-campus.css";

export const metadata: Metadata = {
  title: "Welcome to the Doud",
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
  if (params.checkout === "success") {
    try {
      const { fulfillUserPaidSubscription } = await import("@/lib/billing/stripe");
      await fulfillUserPaidSubscription({ userId: user.id, email });
    } catch {
      // The Stripe webhook can still record the payment.
    }
  }
  const signup = await getDoudCampusSignupByEmail(email);
  if (!signup) {
    return <DoudCampusMissing email={email} />;
  }

  if (!signup.userId) {
    await attachDoudCampusUser(email, user.id);
  }

  const school = schoolById(signup.schoolId);

  return (
    <main className="esi-doud-campus esi-doud-campus--dash">
      <p className="esi-doud-campus__kicker">Doud Campus</p>
      <h1 className="esi-doud-campus__title">Welcome to the Doud</h1>
      <p className="esi-doud-campus__lede">
        {signup.name}, {school?.name ?? "your school"}, {labelForLevel(signup.level)}.
      </p>
      {params.checkout === "success" ? (
        <p className="esi-doud-campus__note" role="status">
          Payment received. Student Beta access is active for this period.
        </p>
      ) : null}
      {params.checkout === "canceled" ? (
        <p className="esi-doud-campus__note" role="status">
          Payment was not completed. You can choose Doud again when you are ready.
        </p>
      ) : null}

      <DoudCampusPayButton paid={await userPaidDoudCampus(user.id)} />

      <section className="esi-doud-campus__card">
        <h2>Doud Campus</h2>
        <p>Your group: Shows up soon.</p>
        <p className="esi-doud-campus__hint">
          {signup.timeRanks.length
            ? `Ranked hours: ${signup.timeRanks.map((id, index) => `${index + 1}. ${labelForSlot(id)}`).join("; ")}`
            : `Preference: ${labelForDayPair(signup.dayPair)}, ${labelForTime(signup.timeOfDay)}.`}{" "}
          Groups are placed toward the end of the day.
        </p>
        <div className="esi-doud-campus__chat" aria-disabled="true">
          <h3>Group chat</h3>
          <p>Shows up soon. The chat line opens when your group is set.</p>
        </div>
      </section>

      <section className="esi-doud-campus__card">
        <h2>Welcome Douds</h2>
        <p>Date and time will come up soon.</p>
        <p className="esi-doud-campus__hint">
          We will not meet through Fall break (week of October 12, 2026) and Thanksgiving break (week of
          November 23, 2026).
        </p>
      </section>
    </main>
  );
}
