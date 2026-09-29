"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { landing } from "@/components/landing-aba/landing-content";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";

/**
 * First screen on the time machine.
 * Light: You create / Doud remembers. Dark: the rewind line.
 * [for doud] opens Meet Doud. [for douds] opens Doud Campus.
 * Signed-in visits to / leave for the workspace.
 */
export function LandingHeroIntro() {
  const { me, ready } = useLandingMe();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!ready || !me) return;
    if (pathname === "/") router.replace("/workspace");
  }, [ready, me, pathname, router]);

  return (
    <div className="esi-landing__hero-copy">
      <h1 className="esi-landing__memory">
        <span className="esi-landing__memory-for-light">
          <span className="esi-landing__memory-line">{landing.hero.memoryLine}</span>
          <span className="esi-landing__memory-line esi-landing__memory-line--soft">{landing.hero.memorySoft}</span>
        </span>
        <span className="esi-landing__memory-for-dark">{landing.hero.darkLine}</span>
      </h1>
      <p className="esi-landing__memory-lede esi-landing__memory-for-light">{landing.hero.memoryLede}</p>
      <div className="esi-landing__memory-actions">
        <Link href="/meet-doud" className="esi-landing__begin esi-landing__begin--highlight group">
          <span className="esi-landing__begin-bracket" aria-hidden>
            [
          </span>
          <span className="esi-landing__begin-label">{landing.hero.forDoud}</span>
          <span className="esi-landing__begin-bracket" aria-hidden>
            ]
          </span>
        </Link>
        <Link href="/joindoudcampus" className="esi-landing__begin esi-landing__begin--quiet group">
          <span className="esi-landing__begin-bracket" aria-hidden>
            [
          </span>
          <span className="esi-landing__begin-label">{landing.hero.forDouds}</span>
          <span className="esi-landing__begin-bracket" aria-hidden>
            ]
          </span>
        </Link>
      </div>
    </div>
  );
}
