"use client";

import { useEffect, useState } from "react";
import { enterpriseHero } from "@/lib/enterprise/enterprise-content";

const SCENES = [
  {
    id: "studio-a",
    label: "Studio A",
    lines: [86, 58, 44],
    caption: "Studio A · local Chronicle",
  },
  {
    id: "studio-b",
    label: "Studio B",
    lines: [64, 82, 52],
    caption: "Studio B · local Chronicle",
  },
  {
    id: "campus",
    label: "Campus",
    lines: [88, 72, 64],
    caption: enterpriseHero.visualCaption,
  },
] as const;

const CYCLE_MS = 2800;

export function EnterpriseHeroVisual() {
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
    <div className="esi-enterprise-hero-grid__visual" aria-hidden>
      <div
        className={`esi-enterprise-hero-grid__visual-frame${reduceMotion ? "" : " is-live"}`}
        data-scene={scene.id}
      >
        <div className="esi-enterprise-hero-grid__visual-chrome">
          <span />
          <span />
          <span />
        </div>
        <div className="esi-enterprise-hero-grid__visual-tabs">
          {SCENES.map((tab, i) => (
            <span
              key={tab.id}
              className={i === (reduceMotion ? 2 : sceneIndex) ? "is-active" : undefined}
            >
              {tab.label}
            </span>
          ))}
        </div>
        <div key={scene.id} className="esi-enterprise-hero-grid__visual-lines">
          {scene.lines.map((width, i) => (
            <span
              key={`${scene.id}-${i}`}
              style={{ width: `${width}%`, animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>
        <p key={`cap-${scene.id}`} className="esi-enterprise-hero-grid__visual-caption">
          {scene.caption}
        </p>
      </div>
    </div>
  );
}
