import { LandingAnalytics } from "@/components/analytics/LandingAnalytics";
import {
  LandingChronicleBand,
  LandingHeroBand,
  LandingRememberBand,
} from "@/components/landing-aba/LandingBands";
import {
  LandingDeferredAfterChronicle,
  LandingDeferredStory,
} from "@/components/landing-aba/LandingDeferredSections";
import { LandingHomeScroll } from "@/components/landing-aba/LandingHomeScroll";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingChangelog } from "@/components/landing-aba/LandingChangelog";
import { LandingTimeTravelInvite } from "@/components/landing-aba/LandingTimeTravelInvite";
import { LandingJoinTeam } from "@/components/landing-aba/LandingJoinTeam";
import { LandingTeamThoughts } from "@/components/landing-aba/LandingTeamThoughts";
import { LandingArcBody, type LandingArc } from "@/components/landing-aba/landing-arcs";
import { DarkHueHero } from "@/components/landing-aba/DarkHueHero";
import { HomepageGetInLine, HomepageHeroGame } from "@/components/time-machine-game/HomepageHeroGame";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";

function CurrentStory({ theme }: { theme: EsiTheme }) {
  if (theme === "dark") {
    return (
      <>
        <DarkHueHero serverTheme={theme} />
        <HomepageGetInLine />
        <LandingDeferredStory />
        <LandingChronicleBand />
        <LandingDeferredAfterChronicle />
        <LandingRememberBand />
        <LandingTimeTravelInvite />
        <LandingChangelog />
        <LandingJoinTeam />
        <LandingTeamThoughts />
      </>
    );
  }

  return (
    <>
      <LandingHeroBand still />
      <HomepageGetInLine />
      <section className="esi-landing__hero esi-landing__hero--drawer relative px-6 md:px-10">
        <div className="esi-landing__hero-motion esi-landing__hero-drawer relative mx-auto w-full">
          <HomepageHeroGame still />
        </div>
      </section>
    </>
  );
}

/**
 * ABA storyline landing (light + dark via data-esi-theme). Isolated under
 * landing-aba so production scroll-machine can keep components/landing.
 * Light: still first view, then the signup block, then rewind and fast forward with no film.
 * Dark: Hue opening, the same signup block, then the scroll story.
 * `arc` is for local order studies under /dev/arc/*; `/` renders without it.
 */
export function AbaLanding({
  arc,
  theme = "light",
}: {
  arc?: LandingArc;
  theme?: EsiTheme;
} = {}) {
  return (
    <LandingMeProvider>
      {arc ? null : <LandingAnalytics />}
      <LandingHomeScroll />
      <div className="esi-landing esi-landing--aba min-h-screen">
        <div className="esi-landing__story-canvas" aria-hidden />
        <div className="relative z-10">
          <LandingSiteHeader />

          {arc && arc !== "current" ? <LandingArcBody arc={arc} /> : <CurrentStory theme={theme} />}

          <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
