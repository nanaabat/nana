import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { GetDoudDownloads } from "@/components/doud/GetDoudDownloads";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { redirectToAuth } from "@/lib/auth/redirect-to-auth";
import {
  DOUD_DOWNLOAD_CHECKOUT_PATH,
  DOUD_DOWNLOAD_PAGE_PATH,
  DOUD_DOWNLOAD_PRICING_PATH,
  resolveDoudDownloadEntitlement,
} from "@/lib/doud/download-entitlement";
import "./get-doud.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Get Doud",
  description: "Download the Doud Desktop Host for Mac, Windows, and Linux.",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * wedoudin.com/get-doud: the top "doud" button lands here.
 * Signed out → sign-in and back. Admins and paid beta → downloads. Everyone else → paywall.
 */
export default async function GetDoudPage() {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    await redirectToAuth(DOUD_DOWNLOAD_PAGE_PATH);
  }

  const entitlement = await resolveDoudDownloadEntitlement(
    user ? { id: user.id, email: user.email } : null,
  );

  return (
    <CareersShell hideSignIn={Boolean(user)}>
      <div className="esi-get-doud">
        {entitlement.status === "allowed" ? (
          <GetDoudDownloads />
        ) : (
          <section className="esi-get-doud__paywall" aria-labelledby="get-doud-paywall-title">
            <p className="esi-get-doud__kicker">Doud Desktop Host</p>
            <h1 id="get-doud-paywall-title" className="esi-get-doud__title">
              Doud is in paid beta.
            </h1>
            <p className="esi-get-doud__body">
              Join the beta with your invite code to download Doud for Mac, Windows, and Linux.
              $20/month, cancel anytime.
            </p>
            <div className="esi-get-doud__actions">
              <a href={DOUD_DOWNLOAD_CHECKOUT_PATH} className="esi-get-doud__cta">
                Join the beta
              </a>
              <a href={DOUD_DOWNLOAD_PRICING_PATH} className="esi-get-doud__link">
                See pricing
              </a>
            </div>
            {user?.email ? (
              <p className="esi-get-doud__fine">Signed in as {user.email}.</p>
            ) : null}
          </section>
        )}
      </div>
    </CareersShell>
  );
}
