"use client";

import { useEffect, useState } from "react";
import { joinBetaProgram } from "@/lib/beta/join-beta-program";

const SCENES = [
  {
    id: "kickoff",
    label: "Kickoff",
    lines: [72, 48, 36],
    caption: "Kickoff · one hour",
  },
  {
    id: "path",
    label: "Path",
    lines: [58, 80, 44],
    caption: "Path · beta or head lead",
  },
  {
    id: "commit",
    label: "Commit",
    lines: [84, 66, 52],
    caption: joinBetaProgram.visualCaption,
  },
] as const;

const CYCLE_MS = 2800;

export function JoinBetaHeroVisual() {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const id = window.setInterval(() => {
      setSceneIndex((i) => (i + 1) % SCENES.length);
    }, CYCLE_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion]);

  const scene = SCENES[reduceMotion ? 2 : sceneIndex];

  return (
    <div className="esi-careers-hero-grid__visual" aria-hidden>
      <div
        className={`esi-careers-hero-grid__visual-frame${reduceMotion ? "" : " is-live"}`}
        data-scene={scene.id}
      >
        <div className="esi-careers-hero-grid__visual-chrome">
          <span />
          <span />
          <span />
        </div>
        <div className="esi-careers-hero-grid__visual-tabs">
          {SCENES.map((tab, i) => (
            <span
              key={tab.id}
              className={i === (reduceMotion ? 2 : sceneIndex) ? "is-active" : undefined}
            >
              {tab.label}
            </span>
          ))}
        </div>
        <div key={scene.id} className="esi-careers-hero-grid__visual-lines">
          {scene.lines.map((width, i) => (
            <span
              key={`${scene.id}-${i}`}
              style={{ width: `${width}%`, animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>
        <p key={`cap-${scene.id}`} className="esi-careers-hero-grid__visual-caption">
          {scene.caption}
        </p>
      </div>
    </div>
  );
}
