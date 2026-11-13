import { DoudRememberPair } from "@/components/landing-aba/DoudRememberPair";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { LandingHeroIntro } from "@/components/landing-aba/LandingHeroIntro";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import { HomepageHeroGame } from "@/components/time-machine-game/HomepageHeroGame";
import { LandingSection } from "@/components/landing-aba/LandingSection";
import { LandingTimeMachineDemo } from "@/components/landing-aba/LandingTimeMachineDemo";
import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import { DOUD_SURFACE_NAV, DOUD_TRAVEL_LABEL } from "@/lib/doud/doud-surface-nav";

/** Must sit directly above LandingScrollStory: the scroll story pulls up under this hero dial. */
export function LandingHeroBand({ still = false }: { still?: boolean }) {
  return (
    <section className="esi-landing__hero esi-landing__hero--drawer relative px-6 md:px-10">
      <div className="esi-landing__hero-motion esi-landing__hero-drawer relative mx-auto w-full">
        {still ? (
          <>
            <LandingHeroIntro />
            <div className="esi-landing__hero-machine">
              <LandingTimeMachine quiet />
            </div>
          </>
        ) : (
          <HomepageHeroGame />
        )}
      </div>
    </section>
  );
}

export function LandingChronicleBand({
  travel = true,
  pillars = true,
}: {
  travel?: boolean;
  pillars?: boolean;
} = {}) {
  return (
    <LandingSection id="workspace" className="esi-landing__band--chronicle esi-landing__workspace">
      {travel ? (
        <div className="esi-landing__section-intro">
          <LandingAppleLead strong={`${DOUD_TRAVEL_LABEL}.`} soft="Time travel through what Doud captures." />
          <p className="esi-landing__surface-links">
            {Object.values(DOUD_SURFACE_NAV).map((surface, index) => (
              <span key={surface.label}>
                {index > 0 ? (
                  <span className="esi-landing__surface-links-sep" aria-hidden>
                    {" · "}
                  </span>
                ) : null}
                <DoudSurfaceLink href={surface.path} className="esi-landing__surface-link">
                  {surface.label}
                </DoudSurfaceLink>
              </span>
            ))}
          </p>
        </div>
      ) : null}
      <LandingTimeMachineDemo pillars={pillars} />
    </LandingSection>
  );
}

export function LandingRememberBand() {
  return (
    <LandingSection id="desktop" className="esi-landing__band--desktop">
      <div className="esi-landing__desktop-inner mx-auto max-w-6xl">
        <DoudRememberPair />
      </div>
    </LandingSection>
  );
}
