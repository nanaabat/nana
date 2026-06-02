/**
 * Product wordmark — luminance only (no chroma). Use in shell headers and marketing.
 */
export function EsiWordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-lg font-semibold tracking-tight text-[var(--esi-text)] ${className}`.trim()}
    >
      Esi
      <span
        className="h-2 w-2 shrink-0 rounded-full bg-[var(--esi-text)] opacity-90 shadow-[0_0_10px_rgba(255,255,255,0.15)]"
        aria-hidden
      />
    </span>
  );
}
