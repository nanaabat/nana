import Link from "next/link";
import { Newsreader } from "next/font/google";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import "@/app/landing-making.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

/** Quiet editorial copy, then the one homepage film. */
export function LandingMakingBuddy() {
  return (
    <section id="hey-doud" className={`esi-making ${newsreader.className}`} aria-label="Make with Doud">
      <div className="esi-making__copy">
        <p>Doud is your making buddy. Got a wild idea? Let's make it.</p>
        <p>
          Talk to Doud, sketch together, or simply start making. Doud works alongside you, right inside the apps you
          already use.
        </p>
        <p>
          Whether you're inventing something new, building the next big electric car, figuring out how to teleport, or
          exploring an idea no one's ever thought of before, Doud helps you explore the impossible and bring your
          wildest ideas to life.
        </p>
        <p className="esi-making__link">
          <Link href="/waitlist">Make with Doud ›</Link>
        </p>
      </div>
      <DoudClip {...DOUD_CLIPS.hey} className="esi-making__film" />
    </section>
  );
}
