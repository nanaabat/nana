"use client";

/** CAD wireframes of the three editorial looks — for desktop screen. */
export function FashionCadTriptych({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 960 440" className={className} aria-hidden>
      <defs>
        <pattern id="fc-cad-grid" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(37,99,235,0.16)" strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect width="960" height="440" fill="url(#fc-cad-grid)" />

      {/* Krasnikov coat — CAD */}
      <g transform="translate(168 220)" stroke="#2563eb" fill="rgba(37,99,235,0.06)" strokeWidth="1.4">
        <ellipse cx="0" cy="-118" rx="10" ry="12" fill="none" />
        <path d="M -42 -88 Q -52 -40 -38 12 L -28 58 Q 0 68 28 58 L 38 12 Q 52 -40 42 -88 Q 0 -98 -42 -88 Z" />
        <circle cx="-18" cy="-20" r="5" fill="none" />
        <circle cx="8" cy="-8" r="4" fill="none" />
        <circle cx="-8" cy="18" r="5" fill="none" />
        <line x1="-8" y1="68" x2="-10" y2="118" />
        <line x1="8" y1="68" x2="10" y2="118" />
      </g>

      {/* Schiaparelli column — CAD */}
      <g transform="translate(480 220)" stroke="#2563eb" fill="rgba(37,99,235,0.05)" strokeWidth="1.4">
        <ellipse cx="0" cy="-118" rx="44" ry="10" fill="#fff" stroke="#2563eb" />
        <ellipse cx="0" cy="-98" rx="12" ry="14" fill="rgba(210,165,130,0.2)" stroke="rgba(37,99,235,0.5)" />
        <path d="M -26 -72 L -32 -58 L -28 88 Q 0 96 28 88 L 32 -58 L 26 -72 Z" />
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx="0" cy={-28 + i * 28} r="4" fill="#f59e0b" stroke="#d97706" strokeWidth="0.8" />
        ))}
        <line x1="-4" y1="96" x2="-6" y2="118" />
        <line x1="4" y1="96" x2="6" y2="118" />
      </g>

      {/* Nina Ricci wings — CAD */}
      <g transform="translate(792 220)" stroke="#2563eb" fill="rgba(37,99,235,0.05)" strokeWidth="1.4">
        <ellipse cx="0" cy="-118" rx="50" ry="12" fill="rgba(20,20,20,0.15)" />
        <path d="M -14 -88 Q -58 -72 -52 -18 Q -38 38 -12 28 Q 0 18 12 28 Q 38 38 52 -18 Q 58 -72 14 -88 Z" opacity={0.85} />
        <path d="M -22 -72 L -26 -8 L -18 48 L 18 48 L 26 -8 L 22 -72 Z" fill="rgba(255,255,255,0.5)" />
        <circle cx="-6" cy="-18" r="4" fill="none" />
        <circle cx="10" cy="-4" r="4" fill="none" />
        <circle cx="-38" cy="-28" r="4" fill="none" />
        <circle cx="40" cy="-24" r="4" fill="none" />
        <circle cx="-32" cy="8" r="5" fill="rgba(220,38,38,0.35)" stroke="#dc2626" />
        <line x1="-6" y1="48" x2="-10" y2="118" />
        <line x1="8" y1="48" x2="14" y2="116" />
      </g>

      {/* CAD dimension ticks */}
      <g stroke="rgba(37,99,235,0.35)" strokeWidth="0.6" fill="none">
        <path d="M 120 400 L 120 388 M 114 394 L 126 394" />
        <path d="M 840 400 L 840 388 M 834 394 L 846 394" />
      </g>
    </svg>
  );
}

