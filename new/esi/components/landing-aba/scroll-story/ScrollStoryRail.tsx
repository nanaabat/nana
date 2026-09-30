import {
  SCROLL_STORY_RAIL,
  SCROLL_STORY_VERSION_MARKS,
} from "@/lib/landing/scroll-story";

/** Bottom Chronicle rail: links to CAD, then each saved moment lights; "here" marks the current one. */
export function ScrollStoryRail() {
  const { chronicle, cad } = SCROLL_STORY_RAIL;

  return (
    <div className="esi-scroll-story__rail esi-scroll-story__rail--machine" aria-hidden>
      <span className="esi-scroll-story__rail-brand">TIME MACHINE</span>
      <div className="esi-scroll-story__rail-track" />
      <div className="esi-scroll-story__rail-fill" />
      <div
        className="esi-scroll-story__rail-link-bridge"
        style={{
          left: `${chronicle * 100}%`,
          width: `calc((${cad - chronicle}) * 100% * var(--esi-ss-rail-link, 0))`,
        }}
      />
      <div
        className="esi-scroll-story__rail-origin"
        style={{ left: `${chronicle * 100}%` }}
      >
        <span className="esi-scroll-story__rail-origin-ring" />
        <span className="esi-scroll-story__rail-origin-core" />
        <span className="esi-scroll-story__rail-origin-label">CHRONICLE</span>
      </div>
      <div className="esi-scroll-story__rail-cad" style={{ left: `${cad * 100}%` }}>
        <span className="esi-scroll-story__rail-cad-core" />
        <span className="esi-scroll-story__rail-cad-label">CAD</span>
      </div>
      <div className="esi-scroll-story__rail-versions">
        {SCROLL_STORY_VERSION_MARKS.map((m) => (
          <div
            key={m.id}
            className={`esi-scroll-story__rail-version${m.branch ? " esi-scroll-story__rail-version--branch" : ""}`}
            data-version={m.id}
            style={{
              left: `${m.pos * 100}%`,
              ["--lit" as string]: `var(--esi-ss-mark-${m.id}-lit, 0)`,
              ["--here" as string]: `var(--esi-ss-mark-${m.id}-here, 0)`,
            }}
          >
            <span className="esi-scroll-story__rail-version-core" />
            <span className="esi-scroll-story__rail-version-label">{m.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
