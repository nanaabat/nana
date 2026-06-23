import { BetaAccessCard } from "@/components/billing/BetaAccessCard";
import { getCurrentUser } from "@/lib/auth/session";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { buildCheckoutPath } from "@/lib/pricing/tiers";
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

  return (
    <div className="esi-billing-page">
      <BetaAccessCard
        subscription={subscription}
        checkoutSuccess={params.checkout === "success"}
        initialInviteCode={params.invite ?? ""}
      />
      {!subscription?.active && (
        <p className="mt-4 text-sm text-[var(--esi-text-muted)]">
          <a href={buildCheckoutPath()} className="underline text-[var(--esi-text)]">
            Open checkout
          </a>{" "}
          for the full payment summary, or compare plans on{" "}
          <a href="/pricing" className="underline">
            Pricing
          </a>
          .
        </p>
      )}
    </div>
  );
}
