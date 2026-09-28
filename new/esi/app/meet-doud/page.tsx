import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { MeetDoudBooker } from "@/components/doud-meet/MeetDoudBooker";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/doud-campus.css";
import "./meet-doud.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Meet Doud",
  description: "Pick a time to meet Doud. 30 minutes, Eastern Time.",
  path: "/meet-doud",
});

export default function MeetDoudPage() {
  return (
    <CareersShell>
      <div className="esi-meet-doud esi-beta-program esi-beta-program--campus">
        <div className="esi-careers-hero-grid">
          <div className="esi-careers-hero-grid__copy">
            <p className="esi-beta-program__kicker">Meet Doud</p>
            <h1 className="esi-careers-hero-grid__line">
              Pick a <span className="esi-doud-campus__mark">time</span>.
            </h1>
            <p className="esi-doud-campus__define">30 minutes. Eastern Time.</p>
            <p className="esi-careers-hero-grid__body">
              A short look at how Doud keeps the memory of your work.
            </p>
          </div>
          <div className="esi-careers-hero-grid__visual">
            <div className="esi-careers-hero-grid__visual-frame">
              <MeetDoudBooker />
            </div>
          </div>
        </div>
      </div>
    </CareersShell>
  );
}
