import { LandingCta } from "@/components/landing-aba/LandingCta";
import { LandingSection } from "@/components/landing-aba/LandingSection";
import { landing } from "@/components/landing-aba/landing-content";

/** Big invite before changelog — headline + Here CTA. */
export function LandingTimeTravelInvite() {
  const { headline, cta, ctaSignedIn } = landing.timeTravelInvite;

  return (
    <LandingSection id="begin" className="esi-tt-invite" aria-labelledby="tt-invite-heading">
      <div className="esi-tt-invite__inner mx-auto max-w-4xl text-center">
        <h2 id="tt-invite-heading" className="esi-tt-invite__headline">
          {headline}
        </h2>
        <LandingCta variant="closing" label={cta} signedInLabel={ctaSignedIn} />
      </div>
    </LandingSection>
  );
}
