"use client";

const SCENE = {
  id: "studio",
  label: "Studio",
  lines: [78, 52, 40],
  caption: "Studio · local craft",
  tabs: [
    { id: "studio", label: "Studio" },
    { id: "timeline", label: "Timeline" },
    { id: "disk-web", label: "Disk + Web" },
  ],
} as const;

export function CareersHeroVisual() {
  return (
    <div className="esi-careers-hero-grid__visual" aria-hidden>
      <div className="esi-careers-hero-grid__visual-frame" data-scene={SCENE.id}>
        <div className="esi-careers-hero-grid__visual-chrome">
          <span />
          <span />
          <span />
        </div>
        <div className="esi-careers-hero-grid__visual-tabs">
          {SCENE.tabs.map((tab, i) => (
            <span key={tab.id} className={i === 0 ? "is-active" : undefined}>
              {tab.label}
            </span>
          ))}
        </div>
        <div className="esi-careers-hero-grid__visual-lines">
          {SCENE.lines.map((width, i) => (
            <span key={`${SCENE.id}-${i}`} style={{ width: `${width}%` }} />
          ))}
        </div>
        <p className="esi-careers-hero-grid__visual-caption">{SCENE.caption}</p>
      </div>
    </div>
  );
}
