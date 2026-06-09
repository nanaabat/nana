import Link from "next/link";
import { EsiWordmark } from "@/components/brand/EsiWordmark";
import { LandingCta } from "@/components/landing/LandingCta";
import { LandingDeferredStory } from "@/components/landing/LandingDeferredSections";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingMeProvider } from "@/components/landing/LandingMeProvider";
import { LandingSection } from "@/components/landing/LandingSection";
import { LandingTimeMachineDemo } from "@/components/landing/LandingTimeMachineDemo";
import { LandingTimeMachine } from "@/components/landing/LandingTimeMachine";
import { landing, supportedFiles } from "@/components/landing/landing-content";
import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";
import { DesktopDownloadTestSiteBanner } from "@/components/desktop/DesktopDownloadTestSiteBanner";
import { LandingPricing } from "@/components/landing/LandingPricing";

/**
 * Landing — one visual storyline:
 * Hero → scroll journey → film beat → three chapters → explore tools → product → begin.
 */
export default function LandingPage() {
  return (
    <LandingMeProvider>
      <div className="esi-landing min-h-screen bg-[var(--esi-bg)]">
        <div className="esi-landing__ambient" aria-hidden>
          <div className="esi-landing__ambient-mesh" />
          <div className="esi-landing__ambient-grid" />
        </div>

        <div className="relative z-10">
          <header className="esi-landing__header sticky top-0 z-40 border-b border-[var(--esi-border)]/90 bg-[var(--esi-bg)]/85 px-6 py-5 backdrop-blur-md md:px-10">
            <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6">
              <Link
                href="/"
                className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--esi-bg)]"
              >
                <EsiWordmark />
              </Link>
              <LandingHeader />
            </div>
          </header>

          <section className="esi-landing__hero relative overflow-hidden px-6 md:px-10">
            <div className="esi-landing__hero-glow pointer-events-none absolute inset-0" aria-hidden />
            <div className="esi-landing__hero-motion relative mx-auto flex w-full max-w-5xl flex-col items-center text-center">
              <p className="esi-landing__brand">{landing.hero.brandLine}</p>

              <h1 className="esi-landing__hello mt-2 leading-[0.95] tracking-tight">
                <span className="esi-landing__hello-lead">{landing.hero.helloLead}</span>{" "}
                <span className="esi-landing__hello-mark">{landing.hero.helloVersion}</span>
                <span className="esi-landing__hello-dot" aria-hidden>.</span>
              </h1>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
                <LandingCta variant="hero" />
              </div>

              <div className="esi-landing__hero-machine mt-5">
                <LandingTimeMachine />
              </div>

              <p className="esi-landing__hero-hint mt-3 font-mono text-[10px] uppercase tracking-[0.32em] text-[var(--esi-text-muted)]">
                {landing.hero.scrollHint}
                <span className="ml-1 inline-block translate-y-px">↓</span>
              </p>
            </div>
          </section>

          <LandingDeferredStory />

          <LandingSection id="workspace" className="esi-landing__band-pop esi-landing__workspace">
            <LandingTimeMachineDemo />
          </LandingSection>

          <LandingSection id="desktop" className="esi-landing__band-pop">
            <div className="mx-auto max-w-6xl">
              <div className="grid gap-10 md:grid-cols-2 md:items-center">
                <div className="esi-landing__lift">
                  <h2 className="text-3xl font-semibold tracking-tight text-[var(--esi-text)] md:text-4xl">
                    {landing.desktop.title}
                  </h2>
                </div>
                <div className="w-full md:max-w-md md:justify-self-end">
                  <div className="space-y-4">
                    <DesktopDownloadTestSiteBanner />
                    <DesktopDownloadCard />
                  </div>
                </div>
              </div>
            </div>
          </LandingSection>

          <LandingSection className="esi-landing__band-pop esi-landing__pricing-band">
            <LandingPricing />
          </LandingSection>

          <LandingSection className="esi-landing__band-pop">
            <div className="mx-auto max-w-4xl text-center">
              <p className="font-mono text-sm text-[var(--esi-text-muted)] md:text-base">
                {supportedFiles.join("  ·  ")}
              </p>
              <p className="mt-3 text-xs text-[var(--esi-text-muted)]">
                {landing.integrations.apps.join(" · ")}
              </p>
            </div>
          </LandingSection>

          <LandingSection className="esi-landing__band-pop">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="esi-landing__headline-line text-[clamp(2.25rem,6vw,3.5rem)] font-semibold leading-[1.05] tracking-tight">
                {landing.closing}
              </h2>
              <LandingCta variant="closing" />
            </div>
          </LandingSection>

          <footer className="esi-landing__footer border-t border-[var(--esi-border)] px-6 py-10 text-center text-xs text-[var(--esi-text-muted)] md:px-10">
            <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <Link href="#workspace" className="transition-colors hover:text-[var(--esi-text)]">
                Timeline
              </Link>
              <span aria-hidden>·</span>
              <Link href="#closer" className="transition-colors hover:text-[var(--esi-text)]">
                Explore
              </Link>
              <span aria-hidden>·</span>
              <Link href="#desktop" className="transition-colors hover:text-[var(--esi-text)]">
                Desktop
              </Link>
              <span aria-hidden>·</span>
              <Link href="#pricing" className="transition-colors hover:text-[var(--esi-text)]">
                Pricing
              </Link>
              <span aria-hidden>·</span>
              <Link href="/legal" className="transition-colors hover:text-[var(--esi-text)]">
                Legal
              </Link>
            </p>
          </footer>
        </div>
      </div>
    </LandingMeProvider>
  );
}
