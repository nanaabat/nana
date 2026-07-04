import { LandingAnalytics } from "@/components/analytics/LandingAnalytics";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { LandingCta } from "@/components/landing-aba/LandingCta";
import { LandingDeferredStory } from "@/components/landing-aba/LandingDeferredSections";
import { LandingHomeScroll } from "@/components/landing-aba/LandingHomeScroll";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSection } from "@/components/landing-aba/LandingSection";
import { LandingTimeMachineDemo } from "@/components/landing-aba/LandingTimeMachineDemo";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import { landing } from "@/components/landing-aba/landing-content";
import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";
import { LandingChangelog } from "@/components/landing-aba/LandingChangelog";
import { LandingTimeTravelInvite } from "@/components/landing-aba/LandingTimeTravelInvite";
import { LandingJoinTeam } from "@/components/landing-aba/LandingJoinTeam";
import { LandingTeamThoughts } from "@/components/landing-aba/LandingTeamThoughts";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

/**
 * ABA storyline landing (light + dark via data-esi-theme). Isolated under
 * landing-aba so production scroll-machine can keep components/landing.
 */
export function AbaLanding() {
  return (
    <LandingMeProvider>
      <LandingAnalytics />
      <LandingHomeScroll />
      <div className="esi-landing esi-landing--aba min-h-screen">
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

          <LandingSection id="workspace" className="esi-landing__band--chronicle esi-landing__workspace">
            <div className="esi-landing__section-intro">
              <LandingAppleLead
                strong="The Chronicle."
                soft="Scrub the spindle. Watch inherit, rejoin, and fork happen on the line."
              />
            </div>
            <LandingTimeMachineDemo />
          </LandingSection>

          <LandingSection id="desktop" className="esi-landing__band--desktop">
            <div className="esi-landing__desktop-inner mx-auto max-w-6xl">
              <DesktopDownloadCard />
            </div>
          </LandingSection>

          <LandingTimeTravelInvite />

          <LandingChangelog />

          <LandingJoinTeam />

          <LandingTeamThoughts />

          <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
