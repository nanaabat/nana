"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { landing } from "@/components/landing-aba/landing-content";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import { BracketButton } from "@/components/time-machine-game/BracketControl";
import { DoudReaction } from "@/components/time-machine-game/DoudReaction";
import { HOMEPAGE_CHALLENGE } from "@/lib/time-machine-game/challenges";
import {
  applyDirection,
  initialVisits,
  isChallengeSolved,
  type MoveDirection,
} from "@/lib/time-machine-game/creation-history";
import { SNEAK_PEEK_PATH } from "@/lib/nav/public-site-menu";
import Link from "next/link";

export function HomepageHeroGame() {
  const { me, ready } = useLandingMe();
  const pathname = usePathname();
  const router = useRouter();
  const challenge = HOMEPAGE_CHALLENGE;
  const [index, setIndex] = useState<number>(challenge.startIndex);
  const [visits, setVisits] = useState<number[]>(() => initialVisits(challenge));

  useEffect(() => {
    if (!ready || !me) return;
    if (pathname === "/") router.replace("/workspace");
  }, [ready, me, pathname, router]);

  const solved = isChallengeSolved(challenge, visits, index);

  function step(direction: MoveDirection) {
    const next = applyDirection(challenge, index, visits, direction);
    if (!next.ok) return;
    setIndex(next.index);
    setVisits(next.visits);
  }

  function replay() {
    setIndex(challenge.startIndex);
    setVisits(initialVisits(challenge));
  }

  return (
    <>
      <div className="esi-landing__hero-copy">
        <h1 className="esi-landing__memory">
          <span className="esi-landing__memory-line">{landing.hero.memoryLine}</span>
          <span className="esi-landing__memory-line esi-landing__memory-line--soft">{landing.hero.memorySoft}</span>
        </h1>
        <div className="esi-landing__memory-actions">
          <BracketButton
            className="esi-landing__begin--highlight group"
            onClick={() => step("rewind")}
            disabled={index <= 0}
          >
            {landing.hero.forDoud}
          </BracketButton>
          <BracketButton
            className="esi-landing__begin--quiet group"
            onClick={() => step("fast-forward")}
            disabled={index >= challenge.nodes.length - 1}
          >
            {landing.hero.forDouds}
          </BracketButton>
        </div>
        {solved ? (
          <div className="esi-tm-found">
            <DoudReaction />
            <p>You found it.</p>
            <p>Time looks good on you.</p>
            <BracketButton onClick={replay}>Replay without signing up</BracketButton>
          </div>
        ) : null}
      </div>
      <div className="esi-landing__hero-machine">
        <LandingTimeMachine
          quiet
          puzzle={{
            index,
            forms: challenge.nodes.map((node) => node.form),
            stamps: challenge.nodes.map((node) => node.stamp),
            onStep: step,
          }}
        />
      </div>
    </>
  );
}

export function HomepageGetInLine() {
  return (
    <section className="esi-tm-more" aria-labelledby="esi-tm-more-heading">
      <p id="esi-tm-more-heading" className="esi-tm-more__line">
        Wanna see more?
      </p>
      <p className="esi-tm-more__line">Get in line.</p>
      <Link href={SNEAK_PEEK_PATH} className="esi-landing__begin">
        <span className="esi-landing__begin-bracket" aria-hidden>
          [
        </span>
        <span className="esi-landing__begin-label">Get in Line</span>
        <span className="esi-landing__begin-bracket" aria-hidden>
          ]
        </span>
      </Link>
    </section>
  );
}
