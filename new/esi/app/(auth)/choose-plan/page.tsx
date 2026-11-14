import Link from "next/link";
import { redirect } from "next/navigation";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { HostMarkSwitch } from "@/components/brand/MarketingHeaderLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import { ensureProfileForUser, profileNeedsOnboarding } from "@/lib/db/profiles";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import "@/app/auth.css";

/**
 * Post-signup plan chooser. Free and Pro both lead to a dashboard;
 * Free goes through welcome onboarding when needed; Pro goes through beta options.
 */
export default async function ChoosePlanPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/signup?next=/choose-plan");
  }

  let needsOnboarding = true;
  try {
    await withSupabaseTimeout("choose-plan.ensureProfile", ensureProfileForUser(user));
    needsOnboarding = await withSupabaseTimeout(
      "choose-plan.onboarding",
      profileNeedsOnboarding(user.id),
    );
  } catch {
    needsOnboarding = true;
  }

  return (
    <div className="esi-auth-page esi-choose-plan-page">
      <div className="esi-auth__ambient" aria-hidden>
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--left" />
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--right" />
      </div>

      <header className="esi-auth__header">
        <div className="esi-landing__header-inner">
          <EsiHomeLink className="esi-landing__logo-link" surface="app" signedIn>
            <HostMarkSwitch esi={<EsiLogo />} />
          </EsiHomeLink>
          <nav className="esi-auth__nav" aria-label="Site">
            <Link
              href="/workspace"
              className="text-sm text-[var(--esi-text-muted)] transition-colors hover:text-[var(--esi-text)]"
            >
              Skip to workspace
            </Link>
          </nav>
        </div>
      </header>

      <main className="esi-choose-plan__intro">
        <p className="esi-choose-plan__eyebrow">You&apos;re in</p>
        <h1 className="esi-choose-plan__title">Choose how you want to start</h1>
        <p className="esi-choose-plan__lede">
          Free or Pro: both open your workspace. Pick a plan below to see the next steps.
        </p>
      </main>

      <section className="esi-auth__pricing-band" aria-label="Choose your plan">
        <LandingPricing
          isLoggedIn
          variant="choose"
          needsOnboarding={needsOnboarding}
        />
      </section>

      <EsiSiteFooter className="esi-auth__site-footer" variant="login" />
    </div>
  );
}
