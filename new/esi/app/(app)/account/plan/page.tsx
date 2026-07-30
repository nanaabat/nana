import { AccountSettingsShell } from "@/components/settings/AccountSettingsShell";
import { BillingPlanGrid } from "@/components/billing/BillingPlanGrid";
import { getCurrentUser } from "@/lib/auth/session";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { redirect } from "next/navigation";

type AccountPlanPageProps = {
  searchParams: Promise<{ checkout?: string; invite?: string; product?: string }>;
};

export default async function AccountPlanPage({ searchParams }: AccountPlanPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/plan");

  const row = await fetchUserSubscription(user.id);
  const subscription = subscriptionSummaryFromRow(row);

  return (
    <AccountSettingsShell
      title="Plan & usage"
      description="Upgrade or manage billing for this account. Same plan surface as Desk Settings."
    >
      <BillingPlanGrid
        subscription={subscription}
        checkoutSuccess={params.checkout === "success"}
        initialInviteCode={params.invite ?? ""}
        initialProduct={params.product ?? ""}
        embeddedInSettings
      />
    </AccountSettingsShell>
  );
}
