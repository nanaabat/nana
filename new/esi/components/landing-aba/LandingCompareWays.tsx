"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

type Side = "old" | "doud";

/** Scatter spots as [x, y, rotate] in percent of the stage: desktop `d`, phone `m`. */
const FILES: readonly { name: string; d: [number, number, number]; m: [number, number, number] }[] = [
  { name: "roof_v1.3dm", d: [14, 40, -9], m: [27, 14, -7] },
  { name: "roof_v2.3dm", d: [25, 72, 7], m: [73, 18, 6] },
  { name: "roof_v2_final.3dm", d: [33, 28, -3], m: [30, 36, 4] },
  { name: "backup_tue.3dm", d: [47, 60, 11], m: [70, 40, -5] },
  { name: "roof_FINAL.3dm", d: [55, 24, -7], m: [26, 58, -4] },
  { name: "dont_delete.3dm", d: [64, 72, 5], m: [74, 62, 7] },
  { name: "roof_FINAL_real.3dm", d: [76, 38, 10], m: [31, 80, 5] },
  { name: "roof_FINAL_real_2.3dm", d: [87, 66, -6], m: [70, 84, -6] },
];

/** The moment that worked, marked on the Chronicle line. */
const HERE = 4;

const ROWS: readonly [string, string][] = [
  ["Save As before every risky move.", "Try it. The moment before stays."],
  ["roof_FINAL_real_2.3dm", "One file. Every version inside."],
  ["A crash takes the afternoon.", "Reopen right where you were."],
  ["Redraw what worked yesterday.", "Land the moment that worked."],
  ["“Why did the roof change?” Dig through email.", "Scrub the Chronicle to where it happened."],
  ["Email files back and forth.", "Branch, compare, bring it together."],
];

/**
 * Old way vs Doud way, right after the Chronicle. Scroll folds the pile of
 * saved copies into one line of moments; the rows spell out the difference.
 */
export function LandingCompareWays() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<Side>("old");

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const render = () => {
      frame = 0;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const p = clamp(-rect.top / scrollable);
      const fold = media.matches ? (p >= 0.5 ? 1 : 0) : ease(clamp((p - 0.3) / 0.4));
      section.style.setProperty("--fold", fold.toFixed(4));
      const next: Side = p >= 0.5 ? "doud" : "old";
      setSide((current) => (current === next ? current : next));
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) {
        window.addEventListener("scroll", schedule, { passive: true });
        schedule();
      } else {
        window.removeEventListener("scroll", schedule);
      }
    };

    const observer = new IntersectionObserver(([entry]) => listen(entry.isIntersecting), {
      rootMargin: "50% 0px",
    });
    observer.observe(track);

    render();
    window.addEventListener("resize", schedule);
    media.addEventListener("change", schedule);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      listen(false);
      window.removeEventListener("resize", schedule);
      media.removeEventListener("change", schedule);
    };
  }, []);

  const showSide = (target: Side) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const scrollable = Math.max(0, rect.height - window.innerHeight);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: window.scrollY + rect.top + scrollable * (target === "old" ? 0.1 : 0.9),
      behavior: reduce ? "auto" : "smooth",
    });
  };

  return (
    <section ref={sectionRef} className="esi-ways" id="compare" aria-labelledby="esi-ways-title">
      <div ref={trackRef} className="esi-ways__track">
        <div className="esi-ways__stage">
          <div className="esi-ways__head">
            <h2 id="esi-ways-title" className="esi-landing__apple-lead">
              <span className="esi-landing__apple-lead-strong">Old way. Doud way.</span>{" "}
              <span className="esi-landing__apple-lead-soft">Made possible by the Chronicle.</span>
            </h2>
            <div className="esi-ways__toggle" role="group" aria-label="Compare">
              <button type="button" aria-pressed={side === "old"} onClick={() => showSide("old")}>
                Old way
              </button>
              <button type="button" aria-pressed={side === "doud"} onClick={() => showSide("doud")}>
                Doud way
              </button>
            </div>
          </div>

          <div className="esi-ways__visual" aria-hidden="true">
            <span className="esi-ways__line" />
            <p className="esi-ways__file-title">
              <strong>roof.3dm</strong>
              <span>Every moment, one file.</span>
            </p>
            {FILES.map((file, i) => (
              <div
                key={file.name}
                className="esi-ways__file"
                data-here={i === HERE ? "" : undefined}
                style={
                  {
                    "--ox-d": file.d[0],
                    "--oy-d": file.d[1],
                    "--rot-d": file.d[2],
                    "--ox-m": file.m[0],
                    "--oy-m": file.m[1],
                    "--rot-m": file.m[2],
                    "--dx": 10 + (i * 80) / (FILES.length - 1),
                  } as CSSProperties
                }
              >
                <span className="esi-ways__doc" />
                <span className="esi-ways__name">{file.name}</span>
                <span className="esi-ways__dot" />
                {i === HERE ? <span className="esi-ways__here">Here</span> : null}
              </div>
            ))}
          </div>

          <div className="esi-ways__captions">
            <p className="esi-ways__caption esi-ways__caption--old">
              Save As. Rename. Hope the right one survived.
            </p>
            <p className="esi-ways__caption esi-ways__caption--doud">
              One file. Every moment kept. Land the one you need.
            </p>
          </div>
        </div>
      </div>

      <div className="esi-ways__rows">
        <div className="esi-ways__rows-head" aria-hidden="true">
          <span>Old way</span>
          <span>Doud way</span>
        </div>
        <ul className="esi-ways__list">
          {ROWS.map(([oldWay, doudWay]) => (
            <li key={doudWay} className="esi-ways__row">
              <p className="esi-ways__old">
                <span className="sr-only">Old way: </span>
                {oldWay}
              </p>
              <p className="esi-ways__doud">
                <span className="sr-only">Doud way: </span>
                {doudWay}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

function ease(k: number) {
  return k * k * (3 - 2 * k);
}
