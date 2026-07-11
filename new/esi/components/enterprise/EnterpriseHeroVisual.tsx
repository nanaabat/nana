"use client";

import { enterpriseHero } from "@/lib/enterprise/enterprise-content";

const SCENE = {
  id: "campus",
  label: "Campus",
  lines: [88, 72, 64],
  caption: enterpriseHero.visualCaption,
  tabs: [
    { id: "studio-a", label: "Studio A" },
    { id: "studio-b", label: "Studio B" },
    { id: "campus", label: "Campus" },
  ],
} as const;

export function EnterpriseHeroVisual() {
  return (
    <div className="esi-enterprise-hero-grid__visual" aria-hidden>
      <div className="esi-enterprise-hero-grid__visual-frame" data-scene={SCENE.id}>
        <div className="esi-enterprise-hero-grid__visual-chrome">
          <span />
          <span />
          <span />
        </div>
        <div className="esi-enterprise-hero-grid__visual-tabs">
          {SCENE.tabs.map((tab) => (
            <span
              key={tab.id}
              className={tab.id === SCENE.id ? "is-active" : undefined}
            >
              {tab.label}
            </span>
          ))}
        </div>
        <div className="esi-enterprise-hero-grid__visual-lines">
          {SCENE.lines.map((width, i) => (
            <span key={`${SCENE.id}-${i}`} style={{ width: `${width}%` }} />
          ))}
        </div>
        <p className="esi-enterprise-hero-grid__visual-caption">{SCENE.caption}</p>
      </div>
    </div>
  );
}
