import { LandingAnalytics } from "@/components/analytics/LandingAnalytics";
import { LandingHeroBand } from "@/components/landing-aba/LandingBands";
import { LandingHomeScroll } from "@/components/landing-aba/LandingHomeScroll";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingArcBody, type LandingArc } from "@/components/landing-aba/landing-arcs";
import { HomepageGetInLine } from "@/components/time-machine-game/HomepageHeroGame";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

function CurrentStory() {
  return (
    <>
      <LandingHeroBand />
      <HomepageGetInLine />
    </>
  );
}

/**
 * ABA storyline landing (light + dark via data-esi-theme). Isolated under
 * landing-aba so production scroll-machine can keep components/landing.
 * `arc` is for local order studies under /dev/arc/*; `/` renders without it.
 */
export function AbaLanding({ arc }: { arc?: LandingArc } = {}) {
  return (
    <LandingMeProvider>
      {arc ? null : <LandingAnalytics />}
      <LandingHomeScroll />
      <div className="esi-landing esi-landing--aba min-h-screen">
        <div className="esi-landing__story-canvas" aria-hidden />
        <div className="relative z-10">
          <LandingSiteHeader />

          {arc && arc !== "current" ? <LandingArcBody arc={arc} /> : <CurrentStory />}

          <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
