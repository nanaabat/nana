type EsiLogoMarkProps = {
  size?: number;
  className?: string;
};

/** Dial mark — spindle / chronograph glyph for favicon-scale and header use. */
export function EsiLogoMark({ size = 28, className = "" }: EsiLogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`esi-logo__mark shrink-0 ${className}`.trim()}
      aria-hidden
    >
      <circle
        cx="16"
        cy="16"
        r="12.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeDasharray="62 14"
        transform="rotate(-108 16 16)"
      />
      <line x1="16" y1="3.5" x2="16" y2="7.25" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <line
        x1="16"
        y1="16"
        x2="16"
        y2="7.75"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.15" fill="currentColor" />
      <circle cx="16" cy="16" r="5.5" stroke="currentColor" strokeWidth="0.65" strokeOpacity="0.35" />
    </svg>
  );
}

type EsiLogoProps = {
  className?: string;
  markSize?: number;
  /** Hide wordmark — mark only (tight layouts). */
  markOnly?: boolean;
};

/** Product logo — dial mark + mono wordmark. */
export function EsiLogo({ className = "", markSize = 28, markOnly = false }: EsiLogoProps) {
  return (
    <span className={`esi-logo inline-flex items-center gap-2.5 ${className}`.trim()}>
      <EsiLogoMark size={markSize} />
      {markOnly ? null : (
        <span className="esi-logo__wordmark" aria-hidden>
          esi
        </span>
      )}
      <span className="sr-only">Esi</span>
    </span>
  );
}
