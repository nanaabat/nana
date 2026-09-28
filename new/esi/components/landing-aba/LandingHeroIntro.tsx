"use client";

import Link from "next/link";
import { landing } from "@/components/landing-aba/landing-content";
import { LandingCta } from "@/components/landing-aba/LandingCta";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";

/**
 * Guest front door on tryesi.com: ESI DOUD, hey doud, and the three Doud actions.
 * Signed-in visitors keep the II.I greeting and Open.
 */
export function LandingHeroIntro() {
  const { me } = useLandingMe();

  if (me) {
    return (
      <>
        <p className="esi-landing__brand">{landing.hero.brandLine}</p>
        <h1 className="esi-landing__hello mt-2 leading-[0.95] tracking-tight">
          <span className="esi-landing__hello-lead">{landing.hero.helloLead}</span>{" "}
          <span className="esi-landing__hello-mark">{landing.hero.helloVersion}</span>
          <span className="esi-landing__hello-dot" aria-hidden>
            .
          </span>
        </h1>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
          <LandingCta variant="hero" />
        </div>
      </>
    );
  }

  return (
    <>
      <p className="esi-landing__brand">{landing.hero.guestBrandLine}</p>
      <h1 className="esi-landing__hello mt-2 leading-[0.95] tracking-tight">
        <span className="esi-landing__hello-lead">{landing.hero.guestHello}</span>
      </h1>
      <div className="esi-landing__doud-actions mt-4">
        <Link href="/pricing" className="esi-landing__doud-download">
          Download Doud
        </Link>
        <Link href="/meet-doud" className="esi-landing__doud-meet">
          Meet Doud
        </Link>
        <Link href="/joindoudcampus" className="esi-landing__doud-campus">
          Doud Campus
        </Link>
      </div>
    </>
  );
}
