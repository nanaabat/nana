"use client";

/**
 * Error boundary. Production must never surface raw exception text
 * (could include query params, emails, or internal paths).
 */
export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--esi-bg)] px-4">
      <div className="max-w-md rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-8 text-center">
        <h1 className="text-lg font-semibold text-[var(--esi-text)]">Something went wrong</h1>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          An unexpected error occurred. Try again, or go home and continue from there.
        </p>
        <div className="mt-6 flex gap-3 justify-center">
          <a
            href="/"
            className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-4 py-2 text-sm text-[var(--esi-text)] hover:bg-[var(--esi-surface)]"
          >
            Go home
          </a>
          <button
            type="button"
            onClick={() => {
              try {
                reset();
              } catch {
                window.location.assign("/");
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
