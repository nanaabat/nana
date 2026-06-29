import { BillingPlanGrid } from "@/components/billing/BillingPlanGrid";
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

  return (
    <BillingPlanGrid
      subscription={subscription}
      checkoutSuccess={params.checkout === "success"}
      initialInviteCode={params.invite ?? ""}
    />
  );
}
