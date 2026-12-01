import type { Metadata } from "next";
import Link from "next/link";
import { DoudGuitarStill } from "@/components/doud-home/DoudGuitarStill";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "sneak peek",
  description: "A simulated look at Doud: a recorded model, and a guitar moving from Rhino to Illustrator.",
  path: "/sneak-peek",
});

export default function SneakPeekPage() {
  return (
    <div className="doud-peek">
      <main>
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
          <Link href="/waitlist" className="doud-ctas__btn doud-ctas__btn--fill">
            join douds
          </Link>
        </p>
      </main>
    </div>
  );
}
