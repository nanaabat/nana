"use client";

import { useEffect, useState } from "react";
import { TIME_MACHINE_BRAND } from "@/lib/copy/time-machine";
import { CloserHeroCar } from "@/components/landing-aba/closer-look/CloserHeroCar";
import { CloserTimeMachineDial } from "@/components/landing-aba/closer-look/CloserTimeMachineDial";

const SCRUB_START = 3;
const SCRUB_END = 11;
const SCRUB_MS = 1800;

function carVariant(idx: number): "base" | "door" | "full" {
  if (idx < 4) return "base";
  if (idx < 8) return "door";
  return "full";
}

/** Esi Chronicle — dial scrubs, viewport shows the model at each save. */
export function CloserChronicleScene({ tone = "light" }: { tone?: "light" | "ink" }) {
  const ink = tone === "ink";
  const [idx, setIdx] = useState(SCRUB_START);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setIdx(SCRUB_END);
      return;
    }

    let current = SCRUB_START;
    setIdx(current);

    const tick = () => {
      current = current >= SCRUB_END ? SCRUB_START : current + 1;
      setIdx(current);
      setPulse(true);
      window.setTimeout(() => setPulse(false), 320);
    };

    const id = window.setInterval(tick, SCRUB_MS);
    return () => window.clearInterval(id);
  }, []);

  const stamp = `v${String(idx + 1).padStart(2, "0")}`;
  const phase = TIME_MACHINE_BRAND.phases[Math.floor(idx / 3) % 4]!;

  return (
    <div className={`esi-closer-machine${ink ? " esi-closer-machine--ink" : ""}${pulse ? " is-scrubbing" : ""}`}>
      <div className="esi-closer-machine__viewport">
        <div className="esi-closer-machine__viewport-head">
          <span className="esi-closer-machine__viewport-tag">Viewport</span>
          <span
            className={`esi-closer-machine__version esi-closer-apple__glass-bubble${pulse ? " is-pulse" : ""}`}
          >
            {stamp}
          </span>
        </div>
        <div className="esi-closer-machine__car-wrap">
          <CloserHeroCar
            key={stamp}
            variant={carVariant(idx)}
            wireframe={ink}
            className="esi-closer-machine__car"
          />
        </div>
        <p className="esi-closer-machine__viewport-caption">
          Model at <strong>{stamp}</strong> · {phase}
        </p>
      </div>

      <div className="esi-closer-machine__bridge" aria-hidden>
        <span className="esi-closer-machine__bridge-line" />
        <span className="esi-closer-machine__bridge-label">scrub</span>
        <span className="esi-closer-machine__bridge-arrow">→</span>
      </div>

      <div className="esi-closer-machine__chronicle">
        <span className="esi-closer-machine__dial-tag">Chronicle dial</span>
        <div className="esi-closer-machine__chronicle-inner">
          <CloserTimeMachineDial activeIdx={idx} />
        </div>
        <p className="esi-closer-machine__dial-caption">
          Dial scrubs through twelve saves — viewport updates in sync.
        </p>
      </div>
    </div>
  );
}
