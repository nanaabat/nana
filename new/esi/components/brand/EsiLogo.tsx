type EsiLogoMarkProps = {
  size?: number;
  className?: string;
};

/** Geometric isometric "e" mark — black/white brand tile for favicon-scale and header use. */
export function EsiLogoMark({ size = 28, className = "" }: EsiLogoMarkProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny brand mark; avoid layout shift from next/image
    <img
      src="/brand/esi-e-iso-bw-icon.png"
      width={size}
      height={size}
      alt=""
      draggable={false}
      className={`esi-logo__mark shrink-0 rounded-[5px] ${className}`.trim()}
      aria-hidden
    />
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
      <span className="sr-only">Esi</span>
    </span>
  );
}
