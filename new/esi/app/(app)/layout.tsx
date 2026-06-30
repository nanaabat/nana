import { redirect } from "next/navigation";
import "../workspace.css";
import "../beta-lounge.css";
import "../beta-lounge-slack.css";
import { AppLayoutClient } from "@/components/layout/AppLayoutClient";
import { redirectToAuth } from "@/lib/auth/redirect-to-auth";
import { requestedAppPath } from "@/lib/auth/login-redirect";
import { getCurrentUser } from "@/lib/auth/session";
import { isCurrentUserAdmin } from "@/lib/auth/require-admin";
import { getBetaMembershipForUser } from "@/lib/beta/membership";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";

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
    await redirectToAuth(await requestedAppPath());
  }

  const displayName =
    user?.user_metadata?.name ?? user?.user_metadata?.full_name ?? user?.email ?? "User";
  const email = user?.email ?? "demo@esi.design";

  const subRow = user ? await fetchUserSubscription(user.id) : null;
  const membership = user
    ? await getBetaMembershipForUser(user.id, user.email)
    : { is_beta_engineer: false, is_staff: false, plan_label: "Free", subscription_status: null };
  const planLabel = membership.plan_label;
  const isAdmin = await isCurrentUserAdmin();
  const isBetaEngineer = membership.is_beta_engineer;

  return (
    <AppLayoutClient
      userDisplayName={displayName}
      userEmail={email}
      planLabel={planLabel}
      isAdmin={isAdmin}
      isBetaEngineer={isBetaEngineer}
    >
      {children}
    </AppLayoutClient>
  );
}
