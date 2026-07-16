import type { Metadata } from "next";
import { GosCliDownloadExperience } from "@/components/gos/GosCliDownloadExperience";
import { getCurrentUser } from "@/lib/auth/session";
import { isSubscriptionStatusActive } from "@/lib/billing/require-subscription";
import { fetchUserSubscription } from "@/lib/db/subscriptions";

export const metadata: Metadata = {
  title: "Download GOS CLI",
  description:
    "Optional Git-style GOS CLI for Seal, Pull, and Zip. Most people use Desk or Desktop instead.",
};

export default async function DownloadGosCliPage() {
  const user = await getCurrentUser();
  let hasPaidAccess = false;
  if (user?.id) {
    const sub = await fetchUserSubscription(user.id);
    hasPaidAccess = Boolean(sub && isSubscriptionStatusActive(sub.status));
  }

  return (
    <main className="esi-workspace min-h-[70vh] px-6 py-12 sm:px-10">
      <div className="mx-auto max-w-2xl">
        <GosCliDownloadExperience
          isLoggedIn={Boolean(user)}
          hasPaidAccess={hasPaidAccess}
        />
      </div>
    </main>
  );
}
