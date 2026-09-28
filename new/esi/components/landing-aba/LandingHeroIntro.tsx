"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { landing } from "@/components/landing-aba/landing-content";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";

const HERO_ACTIONS = [
  { href: "/pricing", label: "Download Doud" },
  { href: "/meet-doud", label: "Meet Doud" },
  { href: "/joindoudcampus", label: "Doud Campus" },
] as const;

/**
 * Homepage hero stays DOUD / hey doud. A session never swaps this block
 * back to ESI II.I. Signed-in visits to / leave for the workspace.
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
    <>
      <p className="esi-landing__brand">{landing.hero.guestBrandLine}</p>
      <h1 className="esi-landing__hello mt-2 leading-[0.95] tracking-tight">
        <span className="esi-landing__hello-lead">{landing.hero.guestHello}</span>
      </h1>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
        {HERO_ACTIONS.map((action) => (
          <Link key={action.href} href={action.href} className="esi-landing__begin group">
            <span className="esi-landing__begin-bracket" aria-hidden>
              [
            </span>
            <span className="esi-landing__begin-label">{action.label}</span>
            <span className="esi-landing__begin-bracket" aria-hidden>
              ]
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
