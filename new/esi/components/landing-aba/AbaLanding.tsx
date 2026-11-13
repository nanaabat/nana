import { LandingAnalytics } from "@/components/analytics/LandingAnalytics";
import {
  LandingCompareWays,
  LandingFeatureStories,
  LandingFilm,
  LandingOneMoreThing,
  LandingOooReveal,
  LandingScrollStory,
  LandingVerseFilm,
} from "@/components/landing-aba/LandingDeferredSections";
import { HomepageClose } from "@/components/landing-aba/HomepageClose";
import { LandingHomeScroll } from "@/components/landing-aba/LandingHomeScroll";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingArcBody, type LandingArc } from "@/components/landing-aba/landing-arcs";
import { DarkHueHero } from "@/components/landing-aba/DarkHueHero";
import { HomepageGetInLine } from "@/components/time-machine-game/HomepageHeroGame";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";
import "@/components/landing-aba/homepage-lower.css";

function HomepageRest() {
  return (
    <>
      <HomepageGetInLine />
      <LandingOneMoreThing />
      <LandingScrollStory />
      <div className="esi-scroll-story-exit" aria-hidden="true" />
      <LandingFilm />
      <LandingVerseFilm />
      <LandingCompareWays />
      <LandingFeatureStories />
      <LandingOooReveal />
      <HomepageClose />
    </>
  );
}

function CurrentStory({ theme }: { theme: EsiTheme }) {
  if (theme === "dark") {
    return (
      <>
        <DarkHueHero serverTheme={theme} />
        <HomepageRest />
      </>
    );
  }

  return (
    <>
      <DarkHueHero serverTheme={theme} />
      <HomepageRest />
    </>
  );
}

/**
 * ABA storyline landing (light + dark via data-esi-theme). Isolated under
 * landing-aba so production scroll-machine can keep components/landing.
 * Light and dark share the Hue opening, then the promise, Hey Doud, the CAD story, dresses, tools, the timeline, what Doud makes possible, OOO, and the close.
 * `arc` is for local order studies under /dev/arc/*; `/` renders without it.
 */
export function AbaLanding({
  arc,
  theme = "light",
  doudSocialMenu = false,
}: {
  arc?: LandingArc;
  theme?: EsiTheme;
  /** wedoudin.com menu is Instagram and X @wedoudin. */
  doudSocialMenu?: boolean;
} = {}) {
  return (
    <LandingMeProvider>
      {arc ? null : <LandingAnalytics />}
      <LandingHomeScroll />
      <div className="esi-landing esi-landing--aba min-h-screen">
        <div className="esi-landing__story-canvas" aria-hidden />
        <div className="relative z-10">
          <LandingSiteHeader doudSocialMenu={doudSocialMenu} />

          {arc && arc !== "current" ? <LandingArcBody arc={arc} /> : <CurrentStory theme={theme} />}

          <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
