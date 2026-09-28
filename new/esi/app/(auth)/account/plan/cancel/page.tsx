import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CancelSubscriptionDesk } from "@/components/billing/CancelSubscriptionDesk";
import { getCurrentUser } from "@/lib/auth/session";
import { loadBillingDesk } from "@/lib/billing/load-billing-desk";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { buildDashboardUsageSnapshot } from "@/lib/dashboard/model-usage";
import { fetchUserSubscription, fetchUserSubscriptionAdmin } from "@/lib/db/subscriptions";
import { extraDoodModelsOnHost } from "@/lib/ooo/dood-host-skus";
import "@/app/billing-cancel.css";

export const metadata: Metadata = {
  title: "Cancel subscription",
};

export default async function CancelSubscriptionPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/plan/cancel");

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

  if (!desk.canCancel && !desk.canResume && !desk.cancelScheduled && !desk.ended) {
    redirect("/account/plan");
  }

  return <CancelSubscriptionDesk desk={desk} />;
}
