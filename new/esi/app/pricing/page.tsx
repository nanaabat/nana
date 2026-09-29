import type { Metadata } from "next";
import { DoudCampusPricing } from "@/components/doud-campus/DoudCampusPricing";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/doud-campus.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Pricing · Esi",
  description: "Free, Beta Student, Beta Individual, Beta Team, and Enterprise. Individual and Team are invite only.",
  path: "/pricing",
});

export default async function PricingPage() {
  const user = await getCurrentUser();

  return (
    <div className="esi-auth-page esi-pricing-page">
      <div className="esi-auth__ambient" aria-hidden>
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--left" />
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--right" />
      </div>

      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>

      <main className="esi-pricing-page__main">
        <DoudCampusPricing surface="public" isLoggedIn={Boolean(user)} />
      </main>

      <EsiSiteFooter className="esi-auth__site-footer" variant="login" />
    </div>
  );
}
