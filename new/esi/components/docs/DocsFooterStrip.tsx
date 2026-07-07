/** Theme + language footer strip (docs parity with Cursor welcome / model pages). */

export function DocsFooterStrip() {
  return (
    <div className="docs-welcome-foot" aria-label="Display and language">
      <div className="docs-welcome-foot-themes" role="group" aria-label="Theme (preview)">
        <button type="button" className="docs-welcome-foot-icon is-active" title="System theme" disabled>
          <IcoMonitor />
        </button>
        <button type="button" className="docs-welcome-foot-icon" title="Light theme" disabled>
          <IcoSun />
        </button>
        <button type="button" className="docs-welcome-foot-icon" title="Dark theme" disabled>
          <IcoMoon />
        </button>
      </div>
      <div className="docs-welcome-foot-lang">
        <IcoGlobe />
        <span>English</span>
      </div>
    </div>
  );
}

function IcoMonitor() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 21h8M12 17v4" strokeLinecap="round" />
    </svg>
  );
}
function IcoSun() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
    </svg>
  );
}
function IcoMoon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M21 14.5A8.5 8.5 0 0110.5 4 8.5 8.5 0 0012 21a8.5 8.5 0 009-6.5z" />
    </svg>
  );
}
function IcoGlobe() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a15 15 0 000 18M12 3a15 15 0 010 18" />
    </svg>
  );
}
