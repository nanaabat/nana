import type { Metadata } from "next";
import Link from "next/link";
import { DoudGuitarStill } from "@/components/doud-home/DoudGuitarStill";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "sneak peek",
  description: "A simulated look at Doud: a recorded model, and a guitar moving from Rhino to Illustrator.",
  path: "/sneak-peek",
});

export default function SneakPeekPage() {
  return (
    <PublicMarketingShell>
      <div className="esi-public-marketing__copy">
        <p className="doud-peek__kicker">Simulated</p>
        <h1>sneak peek</h1>
        <p className="doud-peek__lede">
          Films already recorded for this site. They are simulations, not a live session.
        </p>

        <figure>
          <video
            className="doud-peek__video"
            src="/video-of-doud.mp4"
            controls
            playsInline
            preload="metadata"
          />
          <figcaption>Simulated. Versions of one model.</figcaption>
        </figure>

        <figure>
          <DoudGuitarStill />
          <figcaption>Simulated. Rhino guitar.3dm and Illustrator guitar.ai.</figcaption>
        </figure>

        <p className="doud-peek__cta">
          <Link href="/waitlist" className="esi-landing__begin esi-landing__begin--quiet">
            <span className="esi-landing__begin-bracket" aria-hidden="true">[</span>
            <span className="esi-landing__begin-label">join douds</span>
            <span className="esi-landing__begin-bracket" aria-hidden="true">]</span>
          </Link>
        </p>
      </div>
    </PublicMarketingShell>
  );
}
