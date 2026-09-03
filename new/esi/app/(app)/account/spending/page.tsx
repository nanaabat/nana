import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { buildDashboardUsageSnapshot } from "@/lib/dashboard/model-usage";
import { extraDoodModelsOnHost } from "@/lib/ooo/dood-host-skus";
import { DashboardSpending } from "@/components/dashboard/DashboardSpending";
import "@/app/signup-chronicle.css";

export default async function AccountSpendingPage() {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) redirect("/login?next=/account/spending");
  if (!user) redirect("/login?next=/account/spending");

  const host = (await headers()).get("host");
  const [usage, row] = await Promise.all([
    buildDashboardUsageSnapshot({
      userId: user.id,
      email: user.email,
      extraModels: extraDoodModelsOnHost(host),
    }),
    fetchUserSubscription(user.id).catch(() => null),
  ]);

  return (
    <DashboardSpending usage={usage} subscription={subscriptionSummaryFromRow(row)} />
  );
}
