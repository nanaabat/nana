"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";

const CLIPS = [
  { clip: DOUD_CLIPS.blender, title: "Blender", ratio: "wide" },
  { clip: DOUD_CLIPS.freecad, title: "FreeCAD", ratio: "wide" },
  { clip: DOUD_CLIPS.hey, title: "Inkscape", ratio: "tall" },
  { clip: DOUD_CLIPS.inkscape, title: "Inkscape", ratio: "wide" },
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

/** Same quiet frames as the homepage, one clip at a time. */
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
      {CLIPS.map(({ clip, title, ratio }) => (
        <section key={clip.src} className="doud-peek__block">
          {clip.src === DOUD_CLIPS.hey.src ? (
            <p className="doud-peek__kicker">Hey Doud</p>
          ) : null}
          <h2>{clip.src === DOUD_CLIPS.hey.src ? "Hey Doud." : clip.label}</h2>
          <div className={`doud-peek__stage doud-peek__stage--${ratio}`}>
            <FashionGridDesktop gridReveal={1} desktopForm={1} title={title}>
              <DoudClip {...clip} />
            </FashionGridDesktop>
          </div>
          <JoinDouds />
        </section>
      ))}
    </div>
  );
}
