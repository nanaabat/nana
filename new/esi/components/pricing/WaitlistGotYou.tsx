import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

/** Short waitlist moment. Not a plan picker. */
export function WaitlistGotYou() {
  return (
    <div className="esi-landing esi-landing--aba esi-gotyou min-h-screen">
      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>
      <main className="esi-gotyou__stage">
        <div className="esi-gotyou__lockup">
          <h1 className="esi-gotyou__title">
            <span className="esi-gotyou__do">DO</span>{" "}
            <span className="esi-gotyou__u">U</span>
          </h1>
          <p className="esi-gotyou__got">Doud got you</p>
        </div>
      </main>
      <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
    </div>
  );
}
