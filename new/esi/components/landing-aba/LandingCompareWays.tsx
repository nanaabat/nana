"use client";

import { useState } from "react";

type Way = "old" | "doud";

/**
 * The same roof, named the way the files actually get saved.
 * Scattered in the old way. One history in the Doud way.
 */
const FILES: readonly { name: string; x: number; y: number; rot: number }[] = [
  { name: "roof.3dm", x: 26, y: 12, rot: -8 },
  { name: "roof sketch", x: 74, y: 18, rot: 6 },
  { name: "roof.ai", x: 30, y: 38, rot: 4 },
  { name: "roof.png", x: 70, y: 44, rot: -7 },
  { name: "roof.stp", x: 24, y: 64, rot: -5 },
  { name: "roof.indd", x: 76, y: 68, rot: 8 },
  { name: "roofinal.3dm", x: 48, y: 88, rot: 3 },
];

/** One roof: posts, a dip, the span. White or ink, never orange. */
function RoofMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 160 96" className={className} aria-hidden="true">
      <path d="M8 84 H152" />
      <path d="M40 84 V32" />
      <path d="M120 84 V32" />
      <path d="M18 36 C54 76 106 76 142 36" />
      <path d="M40 32 H18 M120 32 H142" />
      <path d="M58 84 V46 M102 84 V46" />
      <circle cx="40" cy="32" r="3.1" />
      <circle cx="120" cy="32" r="3.1" />
      <circle cx="40" cy="84" r="3.1" />
      <circle cx="120" cy="84" r="3.1" />
      <path className="is-dim" d="M46 92 H114 M46 88.5 V95.5 M114 88.5 V95.5" />
    </svg>
  );
}

function OldFiles() {
  const label = FILES.map((file) => file.name).join(", ");
  return (
    <div className="esi-buddy__scatter" role="img" aria-label={`The same roof as separate files: ${label}`}>
      {FILES.map((file) => (
        <figure
          key={file.name}
          className="esi-buddy__file"
          style={{ ["--x" as string]: file.x, ["--y" as string]: file.y, ["--rot" as string]: file.rot }}
        >
          <RoofMark className="esi-buddy__mark" />
          <figcaption>{file.name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function DoudHistory() {
  const label = FILES.map((file) => file.name).join(", ");
  return (
    <div className="esi-buddy__history" role="img" aria-label={`The same files on one line of history: ${label}`}>
      <RoofMark className="esi-buddy__roof" />
      <ol className="esi-buddy__line">
        {FILES.map((file) => (
          <li key={file.name}>{file.name}</li>
        ))}
      </ol>
    </div>
  );
}

/**
 * One picture. Old way is that roof as separate files, scattered.
 * Doud way is those same files on one line. No chair. No orange.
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
