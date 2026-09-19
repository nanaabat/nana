import { AccountSettingsShell } from "@/components/settings/AccountSettingsShell";
import { BillingPlanGrid } from "@/components/billing/BillingPlanGrid";
import { getCurrentUser } from "@/lib/auth/session";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import {
  fetchUserSubscription,
  fetchUserSubscriptionAdmin,
} from "@/lib/db/subscriptions";
import { redirect } from "next/navigation";

type AccountPlanPageProps = {
  searchParams: Promise<{ checkout?: string; invite?: string; product?: string }>;
};

export default async function AccountPlanPage({ searchParams }: AccountPlanPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/plan");

  // Heal waived / Stripe seats before rendering so Billing does not stick on Free.
  await resolvePlanForUser(user.id, user.email);
  const row =
    (await fetchUserSubscriptionAdmin(user.id)) ??
    (await fetchUserSubscription(user.id));
  const subscription = subscriptionSummaryFromRow(row);

  return (
    <AccountSettingsShell
      title="Billing"
      description="Plan and invoices for this account."
      kicker="Dashboard"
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
