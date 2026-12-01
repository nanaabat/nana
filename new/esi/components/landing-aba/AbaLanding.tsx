import { LandingAnalytics } from "@/components/analytics/LandingAnalytics";
import {
  LandingCompareWays,
  LandingFeatureStories,
  LandingOneMoreThing,
  LandingOooReveal,
  LandingVerseFilm,
} from "@/components/landing-aba/LandingDeferredSections";
import { HomepageClose } from "@/components/landing-aba/HomepageClose";
import { LandingHomeScroll } from "@/components/landing-aba/LandingHomeScroll";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingArcBody, type LandingArc } from "@/components/landing-aba/landing-arcs";
import { DarkHueHero } from "@/components/landing-aba/DarkHueHero";
import { LandingMakingBuddy } from "@/components/landing-aba/LandingMakingBuddy";
import { DoudPossible } from "@/components/doud-home/DoudPossible";
import { DoudRunSection } from "@/components/doud-run/DoudRun";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";
import "@/components/landing-aba/homepage-lower.css";

function HomepageRest() {
  return (
    <>
      <LandingMakingBuddy />
      <LandingOneMoreThing />
      <LandingVerseFilm />
      <LandingCompareWays />
      <DoudPossible />
      <LandingFeatureStories />
      <LandingOooReveal />
      <HomepageClose />
      <DoudRunSection />
    </>
  );
}

function CurrentStory({ theme, chrome }: { theme: EsiTheme; chrome: "esi" | "doud" }) {
  if (theme === "dark") {
    return (
      <>
        <DarkHueHero serverTheme={theme} chrome={chrome} />
        <HomepageRest />
      </>
    );
  }

  return (
    <>
      <DarkHueHero serverTheme={theme} chrome={chrome} />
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
  chrome = "esi",
}: {
  arc?: LandingArc;
  theme?: EsiTheme;
  /** wedoudin.com is Doud. esixvv.com is ESI. */
  chrome?: "esi" | "doud";
} = {}) {
  return (
    <LandingMeProvider>
      {arc ? null : <LandingAnalytics />}
      <LandingHomeScroll />
      <div className="esi-landing esi-landing--aba min-h-screen">
        <div className="esi-landing__story-canvas" aria-hidden />
        <div className="relative z-10">
          <LandingSiteHeader chrome={chrome} />

          {arc && arc !== "current" ? <LandingArcBody arc={arc} /> : <CurrentStory theme={theme} chrome={chrome} />}

          <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
