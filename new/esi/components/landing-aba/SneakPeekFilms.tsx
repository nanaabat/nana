"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";

const CLIPS = [
  {
    clip: DOUD_CLIPS.blender,
    title: "Doud looks at the model and suggests a change.",
    kicker: "",
    ratio: "wide",
    join: true,
  },
  {
    clip: DOUD_CLIPS.fits,
    title: "Doud fits in.",
    kicker: "",
    line: "Pearl on dark, matte on light.",
    ratio: "fit",
    join: true,
  },
] as const;

function JoinDouds() {
  return (
    <p className="doud-peek__cta">
      <Link href="/waitlist" className="esi-landing__begin esi-landing__begin--quiet">
        <span className="esi-landing__begin-bracket" aria-hidden="true">
          [
        </span>
        <span className="esi-landing__begin-label">join douds</span>
        <span className="esi-landing__begin-bracket" aria-hidden="true">
          ]
        </span>
      </Link>
    </p>
  );
}

/** Blender, then the mascot. One plays at a time. Hey Doud stays on the homepage. */
export function SneakPeekFilms() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const blocks = [...root.querySelectorAll<HTMLElement>(".doud-peek__block")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      blocks.forEach((block) => block.classList.add("is-in"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) entry.target.classList.add("is-in");
        }
      },
      { threshold: 0.28 },
    );
    blocks.forEach((block) => observer.observe(block));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="doud-peek" ref={rootRef}>
      <header className="doud-peek__intro">
        <h1>sneak peek</h1>
      </header>
      {CLIPS.map((item) => (
        <section key={item.clip.src} className="doud-peek__block">
          {item.kicker ? <p className="doud-peek__kicker">{item.kicker}</p> : null}
          <h2>{item.title}</h2>
          {"line" in item ? <p className="doud-peek__line">{item.line}</p> : null}
          <div className={`doud-peek__stage doud-peek__stage--${item.ratio}`}>
            <FashionGridDesktop gridReveal={1} desktopForm={1} title="Doud">
              <DoudClip {...item.clip} play="visible" />
            </FashionGridDesktop>
          </div>
          {item.join ? <JoinDouds /> : null}
        </section>
      ))}
    </div>
  );
}
