import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { buildDashboardUsageSnapshot } from "@/lib/dashboard/model-usage";
import { extraDoodModelsOnHost } from "@/lib/ooo/dood-host-skus";
import { DashboardUsage } from "@/components/dashboard/DashboardUsage";
import "@/app/signup-chronicle.css";

export default async function AccountUsagePage() {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) redirect("/login?next=/account/usage");
  if (!user) redirect("/login?next=/account/usage");

  const host = (await headers()).get("host");
  const usage = await buildDashboardUsageSnapshot({
    userId: user.id,
    email: user.email,
    extraModels: extraDoodModelsOnHost(host),
  });

  return <DashboardUsage usage={usage} />;
}
