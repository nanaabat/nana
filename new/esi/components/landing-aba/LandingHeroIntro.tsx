"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { landing } from "@/components/landing-aba/landing-content";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";

/**
 * First screen on the time machine.
 * Both themes: DOUD. / rewind and fast forward for physical creation.
 * [rewind] and [fast forward] step the homepage creation states.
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
        <span className="esi-landing__memory-line">{landing.hero.memoryLine}</span>
        <span className="esi-landing__memory-line esi-landing__memory-line--soft">
          {landing.hero.memorySoft}
        </span>
      </h1>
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
