import type { Metadata } from "next";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import { DOUD_MODEL_WORLD_PATH } from "@/lib/doud/model-display";
import {
  DOUDING_LABEL,
  DOUDING_PATH,
  DOUDS_LABEL,
  DOUDS_PATH,
  DOUD_TRAVEL_LABEL,
  DOUD_TRAVEL_PATH,
} from "@/lib/doud/doud-surface-nav";
import { TAKE_BACK_YOUR_TIME_LABEL } from "@/lib/nav/marketing-signup";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { YC_DOUD_DOWNLOAD_PATH } from "@/lib/yc/reviewer-installers";
import "./yc-doud.css";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: `${DOOD_NAME} · YC`,
    description: `${DOOD_NAME} for Rhino and Illustrator. No sign-in.`,
    path: "/yc/doud",
  }),
  robots: { index: false, follow: false },
};

const LINES = [
  { href: DOUD_TRAVEL_PATH, label: DOUD_TRAVEL_LABEL },
  { href: DOUDING_PATH, label: DOUDING_LABEL },
  { href: DOUDS_PATH, label: DOUDS_LABEL },
  { href: "/meet-doud", label: "Meet Doud" },
  { href: DOUD_MODEL_WORLD_PATH, label: TAKE_BACK_YOUR_TIME_LABEL },
] as const;

export default function YcDoudReviewerPage() {
  return (
    <LandingMeProvider>
      <div className="esi-landing esi-landing--aba min-h-screen">
        <div className="relative z-10">
          <LandingSiteHeader />
          <main className="esi-yc-doud">
            <h1 className="esi-landing__memory">
              <span className="esi-landing__memory-line">Doud.</span>
              <span className="esi-landing__memory-line esi-landing__memory-line--soft">
                Rhino and Illustrator.
              </span>
            </h1>
            <p className="esi-yc-doud__note">No sign-in. One download, both installers.</p>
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
          <EsiSiteFooter className="esi-landing__site-footer" variant="review" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
