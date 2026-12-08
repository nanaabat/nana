import { DoudGotYouHeadline } from "@/components/brand/DoudGotYouHeadline";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { WaitlistJoin } from "@/components/pricing/WaitlistJoin";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

/** Short waitlist moment. Not a plan picker. */
export function WaitlistGotYou({
  referralCode,
  account = false,
}: {
  referralCode?: string | null;
  account?: boolean;
}) {
  return (
    <div className="esi-landing esi-landing--aba esi-gotyou min-h-screen">
      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>
      <main className="esi-gotyou__stage">
        <div className="esi-gotyou__lockup">
          <DoudGotYouHeadline />
          <WaitlistJoin referralCode={referralCode} account={account} />
        </div>
      </main>
      <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
    </div>
  );
}
