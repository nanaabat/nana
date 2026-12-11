import Link from "next/link";
import { Newsreader } from "next/font/google";
import type { LandingVoice } from "@/lib/copy/physical-os";
import "@/app/landing-making.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
});

/** Centered editorial note. The Hey Doud film is the next section. */
export function LandingMakingBuddy({ voice = "doud" }: { voice?: LandingVoice }) {
  const esi = voice === "esi-os";
  return (
    <section
      id="make-with-doud"
      className={`esi-making ${newsreader.className}`}
      aria-label={esi ? "Esi, the operating system for physical systems" : "Make with Doud"}
    >
      <div className="esi-making__copy">
        {esi ? (
          <>
            <p>Esi is the operating system for physical systems.</p>
            <p>Making the physical world programmable, intelligent and coordinated.</p>
            <p>
              Work in the tools you already use. Esi keeps that work on one thread, so a change can be revisited and
              carried forward.
            </p>
          </>
        ) : (
          <>
            <p>{"Doud is your making buddy. Got a wild idea? Let's make it."}</p>
            <p>
              Talk to Doud, sketch together, or simply start making. Doud works alongside you, right inside the apps you
              already use.
            </p>
            <p>
              Whether you&apos;re inventing something new, building the next big electric car, figuring out how to teleport, or
              exploring an idea no one&apos;s ever thought of before, Doud helps you explore the impossible and bring your
              wildest ideas to life.
            </p>
          </>
        )}
        <p className="esi-making__link">
          <Link href="/waitlist">{esi ? "Join ›" : "Make with Doud ›"}</Link>
        </p>
      </div>
    </section>
  );
}
