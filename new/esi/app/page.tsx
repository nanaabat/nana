import Link from "next/link";
import { EsiTagline } from "@/components/brand/EsiTagline";
import { LandingCta } from "@/components/landing/LandingCta";
import { LandingDeferredStory } from "@/components/landing/LandingDeferredSections";
import { LandingSiteHeader } from "@/components/landing/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing/LandingMeProvider";
import { LandingSection } from "@/components/landing/LandingSection";
import { LandingTimeMachineDemo } from "@/components/landing/LandingTimeMachineDemo";
import { LandingTimeMachine } from "@/components/landing/LandingTimeMachine";
import { landing, supportedFiles } from "@/components/landing/landing-content";
import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";
import { DesktopDownloadTestSiteBanner } from "@/components/desktop/DesktopDownloadTestSiteBanner";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

/**
 * Landing — one visual storyline:
 * Hero → scroll journey → film beat → three chapters → explore tools → product → begin.
 */
export default function LandingPage() {
  return (
    <LandingMeProvider>
      <div className="esi-landing min-h-screen">
        <div className="esi-landing__story-canvas" aria-hidden />
        <div className="relative z-10">
          <LandingSiteHeader />

          <section className="esi-landing__hero relative px-6 md:px-10">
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
                <span className="ml-1 inline-block translate-y-px" aria-hidden>
                  ↓
                </span>
              </p>
            </div>
          </section>

          <LandingDeferredStory />

          <LandingSection id="workspace" className="esi-landing__band-pop esi-landing__workspace">
            <div className="esi-landing__tm-demo-intro mx-auto max-w-3xl text-center">
              <p className="esi-landing__tm-demo-eyebrow">{landing.timeMachineDemo.eyebrow}</p>
              <h2 className="esi-landing__tm-demo-title">
                <EsiTagline punct={false} />
              </h2>
              <p className="esi-landing__tm-demo-lede">{landing.timeMachineDemo.lede}</p>
            </div>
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

          <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
