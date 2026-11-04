import type { Metadata } from "next";
import Link from "next/link";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import { DOUD_MODEL_DISPLAY, DOUD_MODEL_WORLD_PATH } from "@/lib/doud/model-display";
import {
  DOUDING_LABEL,
  DOUDING_PATH,
  DOUDS_LABEL,
  DOUDS_PATH,
  DOUD_TRAVEL_LABEL,
  DOUD_TRAVEL_PATH,
} from "@/lib/doud/doud-surface-nav";
import { DOOD_NAME } from "@/lib/ooo/dood";
import "./yc-doud.css";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: `${DOOD_NAME} reviewer preview`,
    description:
      `Y Combinator reviewer preview: ${DOUD_TRAVEL_LABEL}, ${DOUDING_LABEL}, and ${DOUDS_LABEL} on the web, the Doud product story, and installs for Rhino and Illustrator. No sign-in required.`,
    path: "/yc/doud",
  }),
  robots: { index: false, follow: false },
};

const RHINO8_SETUP = "/api/rhino/setup?download=auto&version=8";
const ILLUSTRATOR_SETUP = "/api/illustrator/setup?download=auto";

export default function YcDoudReviewerPage() {
  return (
    <LandingMeProvider>
      <div className="esi-landing esi-landing--aba min-h-screen">
        <div className="relative z-10">
          <LandingSiteHeader />
          <main className="esi-yc-doud">
            <div className="esi-yc-doud__grid">
              <div className="esi-yc-doud__copy">
                <p className="esi-yc-doud__kicker">Y Combinator reviewer preview</p>
                <h1 className="esi-yc-doud__title">
                  Meet <span className="esi-yc-doud__mark">{DOOD_NAME}</span>.
                </h1>
                <p className="esi-yc-doud__lede">
                  {DOOD_NAME} lets you use OOO in the software tools you already use. OOO is our computational
                  memory infrastructure for physical creation. Saves become moments on a timeline you can browse with{" "}
                  {DOUD_TRAVEL_LABEL}. This Y Combinator reviewer preview works without sign-in.
                </p>
                <ul className="esi-yc-doud__steps">
                  <li>
                    <strong>Web (2 min):</strong> Browse public {DOUD_TRAVEL_LABEL}, {DOUDING_LABEL}, and the Doud product story.
                  </li>
                  <li>
                    <strong>Live call (optional):</strong> Book a 30-minute walkthrough with the team.
                  </li>
                  <li>
                    <strong>Rhino (hands-on):</strong> Windows + Rhino 8. Install Doud and capture moments on save.
                  </li>
                </ul>
                <div className="esi-yc-doud__actions">
                  <Link href={DOUD_TRAVEL_PATH} className="esi-yc-doud__cta esi-yc-doud__cta--primary">
                    Open {DOUD_TRAVEL_LABEL}
                  </Link>
                  <Link href={DOUDING_PATH} className="esi-yc-doud__cta">
                    {DOUDING_LABEL}
                  </Link>
                  <DoudSurfaceLink href={DOUDS_PATH} className="esi-yc-doud__cta">
                    {DOUDS_LABEL}
                  </DoudSurfaceLink>
                  <Link href={DOUD_MODEL_WORLD_PATH} className="esi-yc-doud__cta">
                    Doud Product Story
                  </Link>
                  <Link href="/meet-doud" className="esi-yc-doud__cta">
                    Book a live demo
                  </Link>
                </div>
                <section className="esi-yc-doud__download" aria-labelledby="yc-doud-download-heading">
                  <h2 id="yc-doud-download-heading" className="esi-yc-doud__download-title">
                    Doud Live on Rhino and Illustrator
                  </h2>
                  <p className="esi-yc-doud__download-body">
                    Install {DOOD_NAME} in Rhino or Illustrator. Rhino 8 on Windows is the primary hands-on path;
                    Illustrator uses the CEP panel bundle.
                  </p>
                  <div className="esi-yc-doud__download-actions">
                    <a href={RHINO8_SETUP} className="esi-yc-doud__cta esi-yc-doud__cta--primary">
                      Download for Rhino 8 (Windows)
                    </a>
                    <a href={ILLUSTRATOR_SETUP} className="esi-yc-doud__cta">
                      Download for Illustrator
                    </a>
                  </div>
                </section>
              </div>
              <aside className="esi-yc-doud__panel">
                <p className="esi-yc-doud__panel-kicker">What you are seeing</p>
                <h2 className="esi-yc-doud__panel-title">Memory of design work</h2>
                <p className="esi-yc-doud__panel-body">
                  OOO is computational memory infrastructure for physical creation: append-only records and
                  content-addressed geometry. {DOOD_NAME} connects your existing tools and writes models like{" "}
                  {DOUD_MODEL_DISPLAY.echo} to the timeline. Esi shows {DOUD_TRAVEL_LABEL}, {DOUDING_LABEL}, {DOUDS_LABEL},
                  and collaboration on the web.
                </p>
                <p className="esi-yc-doud__panel-meta">
                  Stack: Rust Core on AWS, Next.js on Vercel, Postgres on AWS, Doud on RhinoCommon 8 and Illustrator CEP.
                </p>
              </aside>
            </div>
          </main>
          <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
        </div>
      </div>
    </LandingMeProvider>
  );
}
