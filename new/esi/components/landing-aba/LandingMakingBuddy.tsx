"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Newsreader } from "next/font/google";
import { InviteFriend } from "@/components/site/InviteFriend";
import "@/app/landing-making.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
});

/** Full-viewport editorial screen. The Hey Doud film is the next section. */
export function LandingMakingBuddy() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const root = document.documentElement;
    const observer = new IntersectionObserver(
      ([entry]) => {
        root.classList.toggle("esi-making-open", Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.62));
      },
      { threshold: [0, 0.62, 0.85] },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.classList.remove("esi-making-open");
    };
  }, []);

  return (
    <section
      ref={ref}
      id="make-with-doud"
      className={`esi-making ${newsreader.className}`}
      aria-label="Make with Doud"
    >
      <div className="esi-making__bar">
        <Link href="/" className="esi-making__mark" aria-label="Doud">
          <img className="esi-making__mascot esi-making__mascot--pearl" src="/doud-film/poster.png" alt="" />
          <img
            className="esi-making__mascot esi-making__mascot--graphite"
            src="/doud-film/poster-light.png?v=2"
            alt=""
          />
        </Link>
        <p className="esi-making__auth">
          <Link href="/login">Log in</Link>
          <InviteFriend className="esi-making__invite" />
        </p>
      </div>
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
    </section>
  );
}
