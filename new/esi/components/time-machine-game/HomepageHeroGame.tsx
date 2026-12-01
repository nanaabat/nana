"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { TransparentDoudClip } from "@/components/doud-film/TransparentDoudClip";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { landing } from "@/components/landing-aba/landing-content";
import { BracketButton } from "@/components/time-machine-game/BracketControl";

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

function MeetDoudCue() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const phone = window.matchMedia("(max-width: 767px)");
    const tick = () => {
      if (!phone.matches) {
        setVisible(false);
        return;
      }
      const vh = window.innerHeight;
      const heroBottom = document.querySelector(".esi-hue-hero")?.getBoundingClientRect().bottom ?? 0;
      const section = document.getElementById("esi-doud-connect")?.getBoundingClientRect();
      const heyTop = document.getElementById("hey-doud")?.getBoundingClientRect().top ?? vh + 1;
      const sectionSeen = !!section && section.top < vh * 0.86 && section.bottom > 48;
      const heroStillCovers = heroBottom > vh * 0.78;
      const heyUp = heyTop < vh * 0.78;
      setVisible(sectionSeen && !heroStillCovers && !heyUp);
    };
    tick();
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    phone.addEventListener("change", tick);
    return () => {
      window.removeEventListener("scroll", tick);
      window.removeEventListener("resize", tick);
      phone.removeEventListener("change", tick);
    };
  }, []);

  return (
    <p className={`esi-tm-more__cue${visible ? " is-on" : ""}`}>
      <span>Meet Doud in Action</span>
      <span className="esi-tm-more__cue-arrow" aria-hidden="true" />
    </p>
  );
}

export function HomepageGetInLine() {
  return (
    <section className="esi-tm-more" id="esi-doud-connect" aria-labelledby="esi-doud-connect-heading">
      <p id="esi-doud-connect-heading" className="esi-tm-more__line">
        Doud is an AI companion that sketches, builds, and remembers your work inside the design apps you already use.
      </p>
      <MeetDoudCue />
    </section>
  );
}
