"use client";

import { useOooSessionOptional } from "@/components/ooo/OooSessionProvider";

/**
 * Shown in the app shell after sign-in when OOO session is ready.
 */
export function OooReadyStrip() {
  const ctx = useOooSessionOptional();
  if (!ctx || ctx.loading) return null;

  const { session, error } = ctx;
  if (error) {
    return (
      <div
        className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-[var(--esi-text)]"
        role="status"
      >
        <span className="font-medium">OOO memory</span>
        <span className="text-[var(--esi-text-muted)]"> — {error}</span>
      </div>
    );
  }

  if (!session?.ready) {
    return (
      <div
        className="mb-4 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-4 py-2 text-sm text-[var(--esi-text-muted)]"
        role="status"
      >
        OOO memory is not enabled for this account yet.
      </div>
    );
  }

  const profileCount = session.engine_profiles.length;
  const isDevPreview = session.dev_preview === true;

  return (
    <div
      className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-4 py-2 text-sm text-[var(--esi-text)]"
      role="status"
    >
      <span className="font-medium text-[var(--esi-text)]">
        {isDevPreview ? "OOO ready (dev preview)" : "OOO MVP 1 ready"}
      </span>
      <span className="text-[var(--esi-text-muted)]">
        {isDevPreview
          ? "Sign in to bind your account · "
          : "Signed in · "}
        Engine at {session.ooo_endpoint}
        {profileCount > 1 ? ` · ${profileCount} engine profiles` : ""}
      </span>
    </div>
  );
}
