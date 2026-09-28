import { LandingAnalytics } from "@/components/analytics/LandingAnalytics";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { LandingHeroIntro } from "@/components/landing-aba/LandingHeroIntro";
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
              <LandingHeroIntro />

              <div className="esi-landing__hero-machine mt-5">
                <LandingTimeMachine />
              </div>

              <p className="esi-landing__hero-hint mt-3 font-mono text-[10px] uppercase tracking-[0.32em] text-[var(--esi-text-muted)]">
                {landing.hero.scrollHint}
                <span className="ml-1 inline-block translate-y-px" aria-hidden>
                  ↓
                </span>
              </p>

              <p className="esi-landing__time-machine-hint esi-landing__doud-remembers">
                {landing.hero.remembers}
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
