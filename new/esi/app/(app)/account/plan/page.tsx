import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BillingInvoices } from "@/components/billing/BillingInvoices";
import { BillingPlanGrid } from "@/components/billing/BillingPlanGrid";
import { getCurrentUser } from "@/lib/auth/session";
import { loadBillingDesk } from "@/lib/billing/load-billing-desk";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { buildDashboardUsageSnapshot } from "@/lib/dashboard/model-usage";
import { fetchUserSubscription, fetchUserSubscriptionAdmin } from "@/lib/db/subscriptions";
import { extraDoodModelsOnHost } from "@/lib/ooo/dood-host-skus";

export const metadata: Metadata = {
  title: "Billing & Invoices",
};

type AccountPlanPageProps = {
  searchParams: Promise<{ checkout?: string; invite?: string; product?: string; adjust?: string }>;
};

export default async function AccountPlanPage({ searchParams }: AccountPlanPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/plan");

  await resolvePlanForUser(user.id, user.email);
  const host = (await headers()).get("host");
  const [row, usage] = await Promise.all([
    fetchUserSubscriptionAdmin(user.id).then(
      (adminRow) => adminRow ?? fetchUserSubscription(user.id)
    ),
    buildDashboardUsageSnapshot({
      userId: user.id,
      email: user.email,
      extraModels: extraDoodModelsOnHost(host),
    }),
  ]);
  const subscription = subscriptionSummaryFromRow(row);
  const displayName =
    (user.user_metadata as { full_name?: string; name?: string } | undefined)?.full_name ||
    (user.user_metadata as { name?: string } | undefined)?.name ||
    "";
  const desk = await loadBillingDesk({
    email: user.email ?? "",
    displayName,
    subscription: row,
    usage,
  });
  const adjusting = params.adjust === "1" || !desk.active;

  return (
    <BillingInvoices
      desk={desk}
      checkoutSuccess={params.checkout === "success"}
      adjusting={params.adjust === "1"}
      plans={
        adjusting ? (
          <BillingPlanGrid
            subscription={subscription}
            checkoutSuccess={params.checkout === "success"}
            initialInviteCode={params.invite ?? ""}
            initialProduct={params.product ?? row?.product ?? ""}
            embeddedInSettings
          />
        ) : null
      }
    />
  );
}
