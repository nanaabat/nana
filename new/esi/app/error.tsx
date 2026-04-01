"use client";

/**
 * Error boundary. Catches runtime errors and shows a fallback instead of "Internal Server Error".
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-y-auto bg-[var(--esi-bg)] px-4 py-10"
      role="alert"
    >
      <div className="mx-auto w-full max-w-md rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-8 text-center shadow-lg">
        <h1 className="text-lg font-semibold text-[var(--esi-text)]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          {error.message || "An unexpected error occurred."}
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
            onClick={reset}
            className="rounded-lg bg-[var(--esi-accent)] px-4 py-2 text-sm text-white hover:opacity-90"
          >
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
