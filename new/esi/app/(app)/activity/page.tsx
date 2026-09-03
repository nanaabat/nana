import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import {
  buildDashboardUsageSnapshot,
  type DashboardUsageSnapshot,
} from "@/lib/dashboard/model-usage";
import { extraDoodModelsOnHost } from "@/lib/ooo/dood-host-skus";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import "@/app/signup-chronicle.css";

function demoUsage(extraModels: boolean): DashboardUsageSnapshot {
  return {
    plan: "free",
    planLabel: "Free",
    caps: null,
    used: { lands: null, suggests: null, explores: null },
    models: [
      { id: "echo", label: "Echo", status: "live", hint: "Seals, Capture, Land" },
      ...(extraModels
        ? [
            { id: "orwd", label: "Orwrd", status: "live" as const, hint: "Forward suggest" },
            { id: "mist", label: "Mist", status: "live" as const, hint: "Shared canvas" },
            { id: "inum", label: "Inum", status: "live" as const, hint: "Multi-CAD" },
          ]
        : [
            { id: "orwd", label: "Orwrd", status: "soon" as const, hint: "Coming soon" },
            { id: "mist", label: "Mist", status: "soon" as const, hint: "Coming soon" },
            { id: "inum", label: "Inum", status: "soon" as const, hint: "Coming soon" },
          ]),
    ],
  };
}

export default async function ActivityOverviewPage() {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) redirect("/login?next=/activity");

  const host = (await headers()).get("host");
  const extra = extraDoodModelsOnHost(host);

  if (!user) {
    return <DashboardOverview usage={demoUsage(extra)} subscription={null} />;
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
