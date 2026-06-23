import { BetaAccessCard } from "@/components/billing/BetaAccessCard";
import { getCurrentUser } from "@/lib/auth/session";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { redirect } from "next/navigation";

type BillingPageProps = {
  searchParams: Promise<{ checkout?: string; invite?: string }>;
};

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/billing");

  const row = await fetchUserSubscription(user.id);
  const subscription = subscriptionSummaryFromRow(row);

  if (!subscription?.active && params.invite) {
    return (
      <div className="esi-billing-page">
        <BetaAccessCard
          subscription={subscription}
          checkoutSuccess={params.checkout === "success"}
        />
        <p className="mt-4 text-xs text-[var(--esi-text-muted)]">
          Using invite from signup. Enter the same code above to subscribe.
        </p>
      </div>
    );
  }

  return (
    <div className="esi-billing-page">
      <BetaAccessCard
        subscription={subscription}
        checkoutSuccess={params.checkout === "success"}
      />
    </div>
  );
}
