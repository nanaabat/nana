import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import {
  buildDashboardUsageSnapshot,
  demoDashboardUsageSnapshot,
} from "@/lib/dashboard/model-usage";
import { extraDoodModelsOnHost } from "@/lib/ooo/dood-host-skus";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import "@/app/signup-chronicle.css";

export default async function ActivityOverviewPage() {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) redirect("/login?next=/activity");

  const host = (await headers()).get("host");
  const extra = extraDoodModelsOnHost(host);

  if (!user) {
    return (
      <DashboardOverview usage={demoDashboardUsageSnapshot(extra)} subscription={null} />
    );
  }

  const [usage, row] = await Promise.all([
    buildDashboardUsageSnapshot({
      userId: user.id,
      email: user.email,
      extraModels: extra,
    }),
    fetchUserSubscription(user.id).catch(() => null),
  ]);

  return (
    <DashboardOverview usage={usage} subscription={subscriptionSummaryFromRow(row)} />
  );
}
