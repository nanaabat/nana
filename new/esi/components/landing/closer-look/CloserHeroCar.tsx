/** Metallic side-profile car — reads as product render, not wireframe. */
import { useId } from "react";

export function CloserHeroCar({
  variant = "full",
  wireframe = false,
  className = "",
}: {
  variant?: "full" | "door" | "base" | "restore" | "ink";
  wireframe?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");

  const showDoor = variant === "full" || variant === "door";
  const showWindow = variant === "full";
  const muted = variant === "base" || variant === "restore";

  if (variant === "ink" || wireframe) {
    const bodyOpacity = muted ? 0.42 : 0.92;
    const detailOpacity = muted ? 0.3 : 0.58;
    const accentOpacity = muted ? 0.35 : 0.78;

    return (
      <svg viewBox="0 0 420 200" className={className} aria-hidden role="presentation">
        <defs>
          <linearGradient id={`${uid}-ground`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1d1d1f" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#1d1d1f" stopOpacity="0" />
          </linearGradient>
        </defs>
        <ellipse cx="210" cy="168" rx="130" ry="14" fill={`url(#${uid}-ground)`} />
        <g
          fill="none"
          stroke="#1d1d1f"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M 48 128 L 48 108 L 72 92 L 118 78 L 198 76 L 262 88 L 318 104 L 358 118 L 358 132 L 48 128 Z"
            strokeWidth="1.75"
            strokeOpacity={bodyOpacity}
          />
          <path
            d="M 108 108 L 128 82 L 248 80 L 278 108 Z"
            strokeWidth="1.5"
            strokeOpacity={showWindow ? accentOpacity : detailOpacity}
          />
          <path
            d="M 48 108 L 72 92 L 118 78 L 198 76"
            strokeWidth="1.35"
            strokeOpacity={detailOpacity}
          />
          {showDoor ? (
            <rect
              x="148"
              y="110"
              width="72"
              height="22"
              rx="2"
              strokeOpacity={accentOpacity}
              strokeWidth="2"
            />
          ) : null}
          <circle cx="118" cy="132" r="20" strokeWidth="1.6" strokeOpacity={bodyOpacity} />
          <circle cx="118" cy="132" r="11" strokeWidth="1.2" strokeOpacity={detailOpacity} />
          <circle cx="298" cy="132" r="20" strokeWidth="1.6" strokeOpacity={bodyOpacity} />
          <circle cx="298" cy="132" r="11" strokeWidth="1.2" strokeOpacity={detailOpacity} />
          <line x1="198" y1="76" x2="210" y2="68" strokeWidth="1.2" strokeOpacity={detailOpacity} />
          <line x1="262" y1="88" x2="275" y2="78" strokeWidth="1.2" strokeOpacity={detailOpacity} />
          <path
            d="M 72 92 L 198 76 L 318 104"
            strokeWidth="1"
            strokeOpacity={0.18}
            strokeDasharray="3 5"
          />
        </g>
      </svg>
    );
  }

  const bodyId = `cl-car-body-${uid}`;
  const glassId = `cl-car-glass-${uid}`;
  const highlightId = `cl-car-highlight-${uid}`;
  const shadowId = `cl-car-shadow-${uid}`;

  return (
    <svg
      viewBox="0 0 420 200"
      className={className}
      aria-hidden
      role="presentation"
    >
      <defs>
        <linearGradient id={bodyId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={muted ? "#b8b8bd" : "#d4d4d8"} />
          <stop offset="45%" stopColor={muted ? "#9a9aa0" : "#b0b0b8"} />
          <stop offset="100%" stopColor={muted ? "#7c7c84" : "#8e8e96"} />
        </linearGradient>
        <linearGradient id={glassId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1a2a3a" />
          <stop offset="40%" stopColor="#2d4a62" />
          <stop offset="100%" stopColor="#0f1820" />
        </linearGradient>
        <linearGradient id={highlightId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <filter id={shadowId} x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="rgba(0,0,0,0.22)" />
        </filter>
      </defs>

      <ellipse cx="210" cy="168" rx="148" ry="18" fill="rgba(0,0,0,0.08)" />

      <g filter={`url(#${shadowId})`}>
        <path
          d="M 48 128 L 48 108 L 72 92 L 118 78 L 198 76 L 262 88 L 318 104 L 358 118 L 358 132 Z"
          fill={`url(#${bodyId})`}
          stroke="rgba(0,0,0,0.12)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path
          d="M 48 128 L 48 118 L 88 108 L 300 108 L 340 118 L 358 124 L 358 132 Z"
          fill="rgba(0,0,0,0.06)"
        />
        <path
          d="M 108 108 L 128 82 L 248 80 L 278 108 Z"
          fill={showWindow ? `url(#${glassId})` : `url(#${bodyId})`}
          stroke={showWindow ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.1)"}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {showWindow ? (
          <path
            d="M 108 108 L 128 82 L 248 80 L 278 108 Z"
            fill={`url(#${highlightId})`}
            opacity="0.35"
          />
        ) : null}
        {showDoor ? (
          <rect
            x="148"
            y="110"
            width="72"
            height="22"
            rx="2"
            fill="rgba(30,40,55,0.85)"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="2"
          />
        ) : null}
        <path
          d="M 48 108 L 72 92 L 118 78 L 198 76"
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <g>
          <circle cx="118" cy="132" r="22" fill="#2a2a2e" stroke="rgba(0,0,0,0.2)" strokeWidth="1" />
          <circle cx="118" cy="132" r="14" fill="#4a4a50" />
          <circle cx="118" cy="132" r="5" fill="#888" />
        </g>
        <g>
          <circle cx="298" cy="132" r="22" fill="#2a2a2e" stroke="rgba(0,0,0,0.2)" strokeWidth="1" />
          <circle cx="298" cy="132" r="14" fill="#4a4a50" />
          <circle cx="298" cy="132" r="5" fill="#888" />
        </g>
      </g>
    </svg>
  );
}
