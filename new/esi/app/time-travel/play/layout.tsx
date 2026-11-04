import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import type { ReactNode } from "react";

export default function TimeTravelPlayLayout({ children }: { children: ReactNode }) {
  return (
    <LandingMeProvider>
      <div className="esi-landing esi-landing--aba min-h-screen">
        <LandingSiteHeader />
        <main>{children}</main>
        <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
      </div>
    </LandingMeProvider>
  );
}
