import type { Metadata } from "next";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { DoudGotYouHeadline } from "@/components/brand/DoudGotYouHeadline";
import { YcDoudTape } from "@/components/yc/YcDoudTape";
import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import { vaultAnonHomeRewritePath } from "@/lib/auth/marketing-public-paths";
import {
  DOUDING_LABEL,
  DOUDING_PATH,
  DOUDS_LABEL,
  DOUD_TRAVEL_LABEL,
  DOUD_TRAVEL_PATH,
} from "@/lib/doud/doud-surface-nav";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { YC_DOUD_DOWNLOAD_PATH } from "@/lib/yc/reviewer-installers";
import "@/app/got-you.css";
import "./yc-doud.css";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: `${DOOD_NAME} · YC`,
    description: "DO U Doud got you. No sign-in.",
    path: "/yc/doud",
  }),
  robots: { index: false, follow: false },
};

/** Three public surfaces. No login, no welcome, no vault host bounce. */
const LINES = [
  { href: vaultAnonHomeRewritePath(), label: DOUDS_LABEL },
  { href: DOUDING_PATH, label: DOUDING_LABEL },
  { href: DOUD_TRAVEL_PATH, label: DOUD_TRAVEL_LABEL },
] as const;

export default function YcDoudReviewerPage() {
  return (
    <LandingMeProvider>
      <div className="esi-landing esi-landing--aba min-h-screen">
        <div className="relative z-10">
          <LandingSiteHeader hideAuthCtas />
          <main className="esi-yc-doud">
            <YcDoudTape />
            <DoudGotYouHeadline />
            <p className="esi-yc-doud__note">Rewind mistakes. Fast forward ideas.</p>
            <p className="esi-yc-doud__note">Build things faster for physical creation.</p>
            <div className="esi-landing__memory-actions">
              <a
                href={YC_DOUD_DOWNLOAD_PATH}
                className="esi-landing__begin esi-landing__begin--highlight group"
              >
                <span className="esi-landing__begin-bracket" aria-hidden>
                  [
                </span>
                <span className="esi-landing__begin-label">download</span>
                <span className="esi-landing__begin-bracket" aria-hidden>
                  ]
                </span>
              </a>
            </div>
            <nav className="esi-yc-doud__lines" aria-label="Review">
              {LINES.map((line) => (
                <DoudSurfaceLink key={line.href} href={line.href} className="esi-yc-doud__line">
                  {line.label}
                </DoudSurfaceLink>
              ))}
            </nav>
          </main>
          <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
