"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DoudFilm } from "@/components/doud-film/DoudFilm";
import { TransparentDoudClip } from "@/components/doud-film/TransparentDoudClip";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { landing } from "@/components/landing-aba/landing-content";
import { VisitorConnect } from "@/components/marketing/VisitorConnect";
import { BracketButton } from "@/components/time-machine-game/BracketControl";
import { SNEAK_PEEK_PATH } from "@/lib/nav/public-site-menu";
import { useMarketingStill } from "@/lib/theme/use-marketing-still";
import { MARKETING_WAITLIST_TIER_SNEAK_PEEK } from "@/lib/waitlist/marketing-tiers";

const TAPE_MAX = 5;

export function HomepageHeroGame() {
  const { me, ready } = useLandingMe();
  const pathname = usePathname();
  const router = useRouter();
  const [index, setIndex] = useState(2);
  const [clip, setClip] = useState<"slow" | "rewind" | "forward">("slow");
  const [playId, setPlayId] = useState(0);
  const [ended, setEnded] = useState(false);
  const still = useMarketingStill();

  useEffect(() => {
    if (!ready || !me) return;
    if (pathname === "/") router.replace("/workspace");
  }, [ready, me, pathname, router]);

  useEffect(() => {
    if (!ended) return;
    document.getElementById("esi-doud-connect")?.scrollIntoView({
      behavior: still ? "auto" : "smooth",
      block: "center",
    });
  }, [ended, still]);

  function nudge(direction: "rewind" | "forward") {
    setClip(direction);
    setPlayId((value) => value + 1);
    if (direction === "rewind") {
      const next = Math.max(0, index - 1);
      setIndex(next);
      if (next === 0) setEnded(true);
      return;
    }
    const next = Math.min(TAPE_MAX, index + 1);
    setIndex(next);
    if (next === TAPE_MAX) setEnded(true);
  }

  return (
    <>
      <div className="esi-landing__hero-copy">
        <h1 className="esi-landing__memory">
          <span className="esi-landing__memory-line">{landing.hero.memoryLine}</span>
          <span className="esi-landing__memory-line esi-landing__memory-line--soft">{landing.hero.memorySoft}</span>
        </h1>
        <div className="esi-landing__memory-actions">
          <BracketButton className="esi-landing__begin--highlight group" onClick={() => nudge("rewind")}>
            {landing.hero.forDoud}
          </BracketButton>
          <BracketButton className="esi-landing__begin--quiet group" onClick={() => nudge("forward")}>
            {landing.hero.forDouds}
          </BracketButton>
        </div>
        {ended ? <p className="esi-tm-more__line">The tape ended.</p> : null}
      </div>
      <div className="esi-landing__hero-machine">
        <LandingTimeMachine
          quiet
          tapeIndex={index}
          center={
            clip === "slow" ? (
              <DoudFilm clip="slow" playId={playId} />
            ) : (
              <TransparentDoudClip kind={clip} playId={playId} />
            )
          }
        />
      </div>
    </>
  );
}

export function HomepageGetInLine() {
  return (
    <section className="esi-tm-more" id="esi-doud-connect" aria-labelledby="esi-doud-connect-heading">
      <p id="esi-doud-connect-heading" className="esi-tm-more__line">
        Build physical things faster.
      </p>
      <p className="esi-tm-more__line">Rewinds Mistakes, Fast Forward Ideas.</p>
      <VisitorConnect tier={MARKETING_WAITLIST_TIER_SNEAK_PEEK} nextPath={SNEAK_PEEK_PATH} />
    </section>
  );
}
