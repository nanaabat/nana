"use client";

import { useState } from "react";

type Way = "old" | "doud";

const ink = {
  fill: "none" as const,
  stroke: "#ffffff",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** One chair, the same contour the dress stills use. */
function Chair() {
  return (
    <g {...ink}>
      <path strokeWidth={2.15} d="M48 196 L54 24" />
      <path strokeWidth={2.15} d="M54 30 C74 4 116 2 130 32" />
      <path strokeWidth={2.15} d="M130 32 L134 90" />
      <path strokeWidth={1.7} d="M74 42 L76 96" />
      <path strokeWidth={1.7} d="M100 28 L102 98" />
      <path strokeWidth={2.15} d="M46 98 L146 112" />
      <path strokeWidth={1.75} d="M50 110 L140 124" />
      <path strokeWidth={1.45} d="M62 104 L128 116" />
      <path strokeWidth={2.15} d="M140 112 L154 200" />
      <path strokeWidth={1.6} d="M66 158 L132 168" />
    </g>
  );
}

function FileLabel({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <text
      x={x}
      y={y}
      fill="#9a9a9a"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      fontSize={15}
      textAnchor="middle"
    >
      {children}
    </text>
  );
}

function OldFiles() {
  return (
    <svg viewBox="0 0 720 360" role="img" aria-label="Three separate files: chair_v1, chair_v2, chair_final">
      <g transform="translate(18 18) scale(0.9)">
        <Chair />
      </g>
      <g transform="translate(258 18) scale(0.9)">
        <Chair />
      </g>
      <g transform="translate(498 18) scale(0.9)">
        <Chair />
      </g>
      <FileLabel x={120} y={250}>
        chair_v1
      </FileLabel>
      <FileLabel x={360} y={250}>
        chair_v2
      </FileLabel>
      <FileLabel x={600} y={250}>
        chair_final
      </FileLabel>
    </svg>
  );
}

function DoudHistory() {
  return (
    <svg viewBox="0 0 720 360" role="img" aria-label="One chair, with a single line of history">
      <g transform="translate(248 4) scale(1.12)">
        <Chair />
      </g>
      <path {...ink} strokeWidth={1.7} d="M168 312 H552" />
      <circle cx={168} cy={312} r={3.4} fill="#ffffff" />
      <circle cx={360} cy={312} r={3.4} fill="#ffffff" />
      <circle cx={552} cy={312} r={3.4} fill="#ffffff" />
      <FileLabel x={168} y={338}>
        v1
      </FileLabel>
      <FileLabel x={360} y={338}>
        v2
      </FileLabel>
      <FileLabel x={552} y={338}>
        v3
      </FileLabel>
    </svg>
  );
}

/**
 * One picture. Old way is the chair as separate files.
 * Doud way is that same chair on one line of history.
 */
export function LandingCompareWays() {
  const [way, setWay] = useState<Way>("doud");

  return (
    <section className="esi-buddy" aria-labelledby="buddy-title">
      <div className="esi-buddy__wrap">
        <p className="esi-buddy__eyebrow">YOUR MAKING BUDDY.</p>
        <h2 id="buddy-title" className="esi-buddy__title">
          Old way. Doud way.
        </h2>
        <p className="esi-buddy__sub">Same tools. A different way to make.</p>
        <div className="esi-buddy__toggle" role="radiogroup" aria-label="Way of making">
          <button
            type="button"
            className="esi-buddy__choice"
            role="radio"
            aria-checked={way === "old"}
            onClick={() => setWay("old")}
          >
            Old way
          </button>
          <span className="esi-buddy__bar" aria-hidden />
          <button
            type="button"
            className="esi-buddy__choice"
            role="radio"
            aria-checked={way === "doud"}
            onClick={() => setWay("doud")}
          >
            Doud way
          </button>
        </div>
        <div className="esi-buddy__picture">
          <div className={`esi-buddy__shot${way === "old" ? " is-on" : ""}`}>
            <OldFiles />
          </div>
          <div className={`esi-buddy__shot${way === "doud" ? " is-on" : ""}`}>
            <DoudHistory />
          </div>
        </div>
        <p className="esi-buddy__close">
          <span>Your tools stay.</span>
          <span>Doud comes along.</span>
        </p>
      </div>
    </section>
  );
}
