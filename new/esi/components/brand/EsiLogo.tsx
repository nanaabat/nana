type EsiLogoMarkProps = {
  size?: number;
  className?: string;
};

/**
 * Die-cut Esi mark. Light pages use the black outline.
 * Dark pages use the white outline so the mark reads on black.
 */
export function EsiLogoMark({ size = 28, className = "" }: EsiLogoMarkProps) {
  const cls = `esi-logo__mark shrink-0 ${className}`.trim();
  return (
    <span className={cls} style={{ width: size, height: size }} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny brand mark; avoid layout shift */}
      <img
        src="/brand/esi-mark-light-theme.svg"
        width={size}
        height={size}
        alt=""
        draggable={false}
        className="esi-logo__mark-img esi-logo__mark-img--light"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/esi-mark-dark-theme.svg"
        width={size}
        height={size}
        alt=""
        draggable={false}
        className="esi-logo__mark-img esi-logo__mark-img--dark"
      />
    </span>
  );
}

type EsiLogoProps = {
  className?: string;
  markSize?: number;
  /** Hide wordmark mark only (tight layouts). */
  markOnly?: boolean;
};

/** Product logo geometric e mark + mono wordmark. */
export function EsiLogo({ className = "", markSize = 28, markOnly = false }: EsiLogoProps) {
  return (
    <span className={`esi-logo inline-flex items-center gap-2.5 ${className}`.trim()}>
      <EsiLogoMark size={markSize} />
      {markOnly ? null : (
        <span className="esi-logo__wordmark" aria-hidden>
          esi
        </span>
      )}
      {markOnly ? null : <span className="sr-only">Esi</span>}
    </span>
  );
}
