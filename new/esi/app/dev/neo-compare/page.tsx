"use client";

import { NeoFeatureStage } from "@/components/landing/neo-feature/NeoFeatureStage";
import Link from "next/link";
import { useState } from "react";

const BEATS = [
  { p: 0.1, label: "edge · light" },
  { p: 0.2, label: "1 · v40" },
  { p: 0.38, label: "2 · scrub" },
  { p: 0.54, label: "3 · v80" },
  { p: 0.68, label: "4 · compare" },
  { p: 0.78, label: "keep v40" },
  { p: 0.86, label: "merge" },
  { p: 0.94, label: "ship v80" },
] as const;

/** Standalone preview — use in Cursor Simple Browser: /dev/neo-compare */
export default function NeoCompareDevPage() {
  const [progress, setProgress] = useState(0.78);

  return (
    <main className="esi-neo-dev">
      <NeoFeatureStage progress={progress} />

      <div className="esi-neo-dev__panel">
        <p className="esi-neo-dev__hint">
          Dev preview · Apple iPad carousel · drag slider or tap a beat ·{" "}
          <Link href="/#neo-compare" className="esi-neo-dev__link">
            full scroll on landing
          </Link>
        </p>
        <input
          className="esi-neo-dev__slider"
          type="range"
          min={0}
          max={100}
          value={Math.round(progress * 100)}
          onChange={(e) => setProgress(Number(e.target.value) / 100)}
          aria-label="Time machine scroll progress"
        />
        <div className="esi-neo-dev__beats">
          {BEATS.map((b) => (
            <button
              key={b.label}
              type="button"
              className="esi-neo-dev__beat"
              onClick={() => setProgress(b.p)}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
