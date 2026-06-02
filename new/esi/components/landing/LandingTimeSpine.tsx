/**
 * Vertical “states through time” strip — carries the time-machine metaphor without paragraphs.
 */
export type TimeSpineMoment = {
  time: string;
  title: string;
  lane: string;
  kind: "past" | "now" | "future";
};

export function LandingTimeSpine({ moments }: { moments: readonly TimeSpineMoment[] }) {
  return (
    <div
      className="esi-landing__spine relative mx-auto max-w-md pl-9 md:mx-0 md:max-w-none md:pl-11"
      aria-label="States on the project timeline"
    >
      <div
        className="absolute left-[11px] top-3 bottom-3 w-px bg-[linear-gradient(180deg,transparent_0%,var(--esi-border)_12%,var(--esi-border)_88%,transparent_100%)] md:left-[13px]"
        aria-hidden
      />
      <ol className="relative space-y-0">
        {moments.map((m, i) => {
          const isNow = m.kind === "now";
          const isFuture = m.kind === "future";
          return (
            <li
              key={`${m.time}-${m.title}`}
              className={`relative pb-10 last:pb-2 ${isFuture ? "opacity-50" : ""}`}
            >
              <span
                className={`absolute left-0 top-1.5 flex h-3.5 w-3.5 -translate-x-[2px] items-center justify-center rounded-full border-2 border-[var(--esi-bg)] md:h-4 md:w-4 ${
                  isNow
                    ? "bg-[var(--esi-text)] shadow-[0_0_20px_rgba(255,255,255,0.2)]"
                    : "bg-[var(--esi-surface-elevated)] ring-1 ring-[var(--esi-border)]"
                }`}
                aria-hidden
              />
              <p className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-[var(--esi-text-muted)]">
                {m.time}
              </p>
              <p className={`mt-1 text-sm font-medium ${isNow ? "text-[var(--esi-text)]" : "text-[var(--esi-text-muted)]"}`}>
                {m.title}
              </p>
              <p className="mt-0.5 text-xs text-[var(--esi-text-muted)]">{m.lane}</p>
              {isNow && i < moments.length - 1 ? (
                <p className="mt-3 text-[0.7rem] font-mono text-[var(--esi-text-muted)]">← restore · compare →</p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
