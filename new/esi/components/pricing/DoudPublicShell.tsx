import type { ReactNode } from "react";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

/** Same chrome as the Join Douds page: light field, site header, type. */
export function DoudPublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="esi-landing esi-landing--aba esi-gotyou">
      <div className="esi-gotyou__screen">
        <LandingMeProvider>
          <LandingSiteHeader />
        </LandingMeProvider>
        <main className="esi-gotyou__stage">{children}</main>
      </div>
      <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
    </div>
  );
}
