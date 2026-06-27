/** Shared dashed grid — the only “background” on scroll-story scenes. */
export function ScrollStoryGrid({ className = "" }: { className?: string }) {
  return (
    <div className={`esi-landing__sm-grid-field${className ? ` ${className}` : ""}`} aria-hidden>
      <svg className="esi-landing__sm-grid-svg" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid meet">
        {Array.from({ length: 28 }, (_, i) => (
          <line
            key={`gv-${i}`}
            x1={40 + i * 40}
            y1={0}
            x2={40 + i * 40}
            y2={600}
            stroke="var(--esi-grid-line, rgba(0, 0, 0, 0.07))"
            strokeWidth={1}
            strokeDasharray="2 6"
          />
        ))}
        {Array.from({ length: 16 }, (_, i) => (
          <line
            key={`gh-${i}`}
            x1={0}
            y1={36 + i * 36}
            x2={1200}
            y2={36 + i * 36}
            stroke="var(--esi-grid-line-faint, rgba(0, 0, 0, 0.05))"
            strokeWidth={1}
            strokeDasharray="2 6"
          />
        ))}
      </svg>
    </div>
  );
}
