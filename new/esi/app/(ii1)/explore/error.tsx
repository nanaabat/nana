"use client";

import { useEffect } from "react";

/**
 * Explore / II.I segment error boundary.
 * Soft recovery without raw exception text (may contain paths or params).
 */
export default function ExploreError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[explore/error]", error?.digest ?? error?.message ?? "unknown");
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center bg-[var(--esi-bg)] px-4">
      <div className="max-w-md rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-8 text-center">
        <h1 className="text-lg font-semibold text-[var(--esi-text)]">Something went wrong</h1>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          II.I hit an unexpected error. Try again, or go back to Explore.
        </p>
        <div className="mt-6 flex flex-wrap gap-3 justify-center">
          <a
            href="/explore"
            className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-4 py-2 text-sm text-[var(--esi-text)] hover:bg-[var(--esi-surface)]"
          >
            Explore
          </a>
          <button
            type="button"
            onClick={() => {
              try {
                reset();
              } catch {
                window.location.assign("/explore");
              }
            }}
            className="rounded-lg bg-[var(--esi-accent)] px-4 py-2 text-sm text-[var(--esi-on-accent)] hover:opacity-90"
          >
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
