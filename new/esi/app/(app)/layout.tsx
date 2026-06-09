import { redirect } from "next/navigation";
import "../workspace.css";
import { AppLayoutClient } from "@/components/layout/AppLayoutClient";
import { getCurrentUser } from "@/lib/auth/session";
import { planLabels } from "@/lib/constants/plans";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import type { PlanSlug } from "@/types/user";

/**
 * Logged-in app layout. Uses real session when Supabase configured; demo user otherwise.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user = null;
  let configured = false;
  try {
    configured = isSupabaseConfigured();
    user = await getCurrentUser();
  } catch {
    user = null;
    configured = false;
  }

  if (configured && !user) {
    redirect("/login?redirect=/studio");
  }

  const displayName =
    user?.user_metadata?.name ?? user?.user_metadata?.full_name ?? user?.email ?? "User";
  const email = user?.email ?? "demo@esi.design";
  const plan: PlanSlug = "free"; // TODO: from user metadata or billing table

  return (
    <AppLayoutClient
      userDisplayName={displayName}
      userEmail={email}
      planLabel={planLabels[plan]}
    >
      {children}
    </AppLayoutClient>
  );
}
