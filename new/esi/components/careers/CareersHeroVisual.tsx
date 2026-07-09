"use client";

import { useEffect, useState } from "react";
import { careersHero } from "@/lib/careers/careers-content";

const SCENES = [
  {
    id: "studio",
    label: "Studio",
    lines: [78, 52, 40],
    caption: "Studio · local craft",
  },
  {
    id: "timeline",
    label: "Timeline",
    lines: [62, 84, 48],
    caption: "Timeline · every save",
  },
  {
    id: "disk-web",
    label: "Disk + Web",
    lines: [88, 70, 58],
    caption: careersHero.visualCaption,
  },
] as const;

const CYCLE_MS = 2800;

export function CareersHeroVisual() {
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
