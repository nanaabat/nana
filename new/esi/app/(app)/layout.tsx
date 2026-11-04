import { redirect } from "next/navigation";
import type { Metadata } from "next";
import "../workspace.css";
import "../beta-lounge.css";
import "../beta-lounge-slack.css";
import "../vault-hub.css";
import "../time-machine-chrono.css";
import "../vault-phone.css";
import { AppLayoutClient } from "@/components/layout/AppLayoutClient";
import { redirectToAuth } from "@/lib/auth/redirect-to-auth";
import { requestedAppPath } from "@/lib/auth/login-redirect";
import { getCurrentUser } from "@/lib/auth/session";
import { isCurrentUserAdmin } from "@/lib/auth/require-admin";
import { canAccessBetaHub } from "@/lib/beta/hub-access";
import { getBetaMembershipForUser } from "@/lib/beta/membership";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { extraDoodModelsOnHost } from "@/lib/ooo/dood-host-skus";
import { userPaidDoudCampus } from "@/lib/doud-campus/access";
import { userHasDoodAccess } from "@/lib/ooo/dood-access";
import { headers } from "next/headers";
import { isVaultProductHost } from "@/lib/config/public-hosts";
import packageJson from "../../package.json";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  if (isVaultProductHost(host)) {
    return {
      applicationName: "esi",
      title: "esi",
      description: "Esi Vault: Verse, Vaurs, Vous, and Vaults.",
      manifest: "/vault.webmanifest",
      appleWebApp: {
        capable: true,
        title: "esi",
        statusBarStyle: "default",
      },
      formatDetection: { telephone: false },
      icons: {
        apple: [
          { url: "/icons/esi-vault-apple-180.png", sizes: "180x180", type: "image/png" },
        ],
      },
      robots: {
        index: false,
        follow: false,
        nocache: true,
        googleBot: { index: false, follow: false, noimageindex: true },
      },
    };
  }
  return {
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: { index: false, follow: false, noimageindex: true },
    },
  };
}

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
    const requestHeaders = await headers();
    const host = (requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "")
      .split(",")[0]
      .trim();
    const bare = (requestHeaders.get("x-pathname") || "").replace(/\/+$/, "") || "/";
    // Stale vault cookies used to land on /projects and then the sign-in gate.
    if (isVaultProductHost(host) && (bare === "/" || bare === "/projects")) {
      redirect("/vault");
    }
    await redirectToAuth(await requestedAppPath());
  }

  const displayName =
    user?.user_metadata?.name ?? user?.user_metadata?.full_name ?? user?.email ?? "User";
  const email = user?.email ?? "demo@esi.design";

  let membership = {
    is_beta_engineer: false,
    is_staff: false,
    plan_label: "Free",
    subscription_status: null as string | null,
  };
  let isAdmin = false;

  if (user) {
    try {
      membership = await getBetaMembershipForUser(user.id, user.email);
      isAdmin = await isCurrentUserAdmin();
    } catch {
      // Keep shell usable when billing/admin tables are mid-migration on test.
    }
  }

  const planLabel = membership.plan_label;
  const isBetaEngineer = membership.is_beta_engineer;

  let showBetaHub = isBetaEngineer || isAdmin;
  let showDood = isAdmin;
  if (user) {
    try {
      const hub = await canAccessBetaHub({ userId: user.id, email: user.email });
      showBetaHub = hub.ok;
    } catch {
      // Keep membership-based rail when hub-access helpers fail mid-migration.
    }
    try {
      showDood = await userHasDoodAccess({ userId: user.id, email: user.email });
    } catch {
      showDood = isAdmin || showBetaHub;
    }
    if (!showDood) {
      try {
        showDood = await userPaidDoudCampus(user.id);
      } catch {
        // A campus seat is optional. The checks above still decide the rail.
      }
    }
    if (isAdmin) showDood = true;
  }

  const host = (await headers()).get("host");
  const vaultApp = isVaultProductHost(host);
  const extraDoodModels = extraDoodModelsOnHost(host);
  // Local / esi-test dogfood: show Dood in the rail even without beta membership.
  if (extraDoodModels) showDood = true;

  return (
    <AppLayoutClient
      userDisplayName={displayName}
      userEmail={email}
      planLabel={planLabel}
      appVersion={packageJson.version}
      isAdmin={isAdmin}
      isBetaEngineer={isBetaEngineer}
      showBetaHub={showBetaHub}
      showDood={showDood}
      extraDoodModels={extraDoodModels}
      vaultApp={vaultApp}
    >
      {children}
    </AppLayoutClient>
  );
}
