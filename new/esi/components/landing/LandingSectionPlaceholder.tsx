/**
 * Lightweight placeholders while below-the-fold landing chunks load.
 */
export function LandingSectionPlaceholder({
  label,
  minHeight = "min-h-[50vh]",
  minHeightVh,
}: {
  label: string;
  minHeight?: string;
  /** Exact viewport height — avoids layout jump when deferred chunk hydrates. */
  minHeightVh?: number;
}) {
  return (
    <section
      className={`esi-landing__deferred-placeholder${minHeightVh ? "" : ` ${minHeight}`} flex items-center justify-center px-6 py-16 md:px-10`}
      style={minHeightVh ? { minHeight: `${minHeightVh}vh` } : undefined}
      aria-busy="true"
      aria-label={`Loading ${label}`}
    >
      <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[var(--esi-text-muted)]">
        {label}
      </p>
    </section>
  );
}
