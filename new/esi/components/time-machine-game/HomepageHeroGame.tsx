"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { TransparentDoudClip } from "@/components/doud-film/TransparentDoudClip";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { landing } from "@/components/landing-aba/landing-content";
import { BracketButton } from "@/components/time-machine-game/BracketControl";
import { PlayConnect } from "@/components/time-machine-game/PlaySignup";

const TAPE_MAX = 5;

export function HomepageHeroGame({ still = false }: { still?: boolean }) {
  const { me, ready } = useLandingMe();
  const pathname = usePathname();
  const router = useRouter();
  const [index, setIndex] = useState(2);
  const [clip, setClip] = useState<"rewind" | "forward" | null>(null);
  const [playId, setPlayId] = useState(0);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    if (!ready || !me) return;
    if (pathname === "/") router.replace("/workspace");
  }, [ready, me, pathname, router]);

  useEffect(() => {
    if (still || !ended) return;
    document.getElementById("esi-doud-connect")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [ended, still]);

  function nudge(direction: "rewind" | "forward") {
    setClip(direction === "rewind" ? "rewind" : "forward");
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

  const actions = (
    <div className="esi-landing__memory-actions">
      <BracketButton className="esi-landing__begin--highlight group" onClick={() => nudge("rewind")}>
        {landing.hero.forDoud}
      </BracketButton>
      <BracketButton className="esi-landing__begin--quiet group" onClick={() => nudge("forward")}>
        {landing.hero.forDouds}
      </BracketButton>
    </div>
  );
  const machine = (
    <div className="esi-landing__hero-machine">
      <div className="esi-doud-machine">
        <LandingTimeMachine
          quiet
          tapeIndex={index}
          center={
            !still && clip ? (
              <TransparentDoudClip
                kind={clip === "rewind" ? "rewind" : "forward"}
                playId={playId}
              />
            ) : null
          }
        />
      </div>
    </div>
  );

  if (still) {
    return (
      <>
        {actions}
        {ended ? <p className="esi-tm-more__line">The tape ended.</p> : null}
        {machine}
      </>
    );
  }

  return (
    <>
      <div className="esi-landing__hero-copy">
        <h1 className="esi-landing__memory">
          <span className="esi-landing__memory-line">{landing.hero.memoryLine}</span>
          <span className="esi-landing__memory-line esi-landing__memory-line--soft">{landing.hero.memorySoft}</span>
        </h1>
        {actions}
        {ended ? <p className="esi-tm-more__line">The tape ended.</p> : null}
      </div>
      {machine}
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
      <PlayConnect />
    </section>
  );
}
