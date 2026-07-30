import type { Metadata } from "next";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Pricing · Esi",
  description: "Plans for the Esi design time machine: Free Plan, Individual Beta Test with GOS, Teams, and Enterprise.",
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
        <section
          className="esi-auth__pricing-band esi-auth__pricing-rise"
          aria-label="Plans and pricing"
        >
          <LandingPricing isLoggedIn={Boolean(user)} variant="auth" />
        </section>
      </main>

      <EsiSiteFooter className="esi-auth__site-footer" variant="login" />
    </div>
  );
}
