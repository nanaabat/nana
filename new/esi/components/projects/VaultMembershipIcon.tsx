/** Icon-only cue for owned vs shared vault (no "Owned by you" / "Shared with me" copy). */
export function VaultMembershipIcon({
  shared,
  className = "",
  size = 16,
}: {
  shared: boolean;
  className?: string;
  size?: number;
}) {
  const label = shared ? "Shared vault" : "Your vault";
  return (
    <span
      className={`inline-flex shrink-0 text-[var(--esi-text-muted)] ${className}`.trim()}
      title={label}
      aria-label={label}
      role="img"
    >
      {shared ? (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="5.2" cy="5" r="2.1" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="10.8" cy="5" r="2.1" stroke="currentColor" strokeWidth="1.25" />
          <path
            d="M1.8 13.2c.4-2 1.9-3.2 3.4-3.2s3 1.2 3.4 3.2M7.4 13.2c.4-2 1.9-3.2 3.4-3.2s3 1.2 3.4 3.2"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="5.2" r="2.4" stroke="currentColor" strokeWidth="1.25" />
          <path
            d="M3.2 13.4c.55-2.35 2.35-3.7 4.8-3.7s4.25 1.35 4.8 3.7"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
}
