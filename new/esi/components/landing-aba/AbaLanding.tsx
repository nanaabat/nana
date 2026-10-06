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
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

function CurrentStory() {
  return (
    <>
      <LandingHeroBand />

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
