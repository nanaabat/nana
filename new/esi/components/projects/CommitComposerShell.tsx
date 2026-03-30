"use client";

import type { ReactNode } from "react";

type CommitComposerShellProps = {
  fileCountLabel: string;
  onUndoAll: () => void;
  onKeepAll: () => void;
  onReview?: () => void;
  echoControl?: ReactNode;
  contextThumb?: ReactNode;
  children: ReactNode;
  footerLeft: ReactNode;
  footerRight: ReactNode;
  usageHint?: string;
};

/**
 * Cursor-style commit composer shell — matches desktop commit panel (plan box + Agent/Auto + actions).
 */
export function CommitComposerShell({
  fileCountLabel,
  onUndoAll,
  onKeepAll,
  onReview,
  echoControl,
  contextThumb,
  children,
  footerLeft,
  footerRight,
  usageHint,
}: CommitComposerShellProps) {
  return (
    <div className="esi-commit-composer rounded-2xl border border-[var(--esi-border)] bg-[#141414] text-[var(--esi-text)] shadow-[0_8px_32px_rgba(0,0,0,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-2">
        <button
          type="button"
          className="flex items-center gap-1 rounded-md px-2 py-1 text-left text-xs font-medium text-[var(--esi-text-muted)] hover:bg-white/[0.06] hover:text-[var(--esi-text)]"
          aria-expanded={false}
        >
          <span className="text-[var(--esi-text)]" aria-hidden="true">
            ›
          </span>
          <span>{fileCountLabel}</span>
        </button>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className="rounded-md px-2 py-1 text-xs text-[var(--esi-text-muted)] hover:bg-white/[0.06] hover:text-[var(--esi-text)]"
            onClick={onUndoAll}
          >
            Undo All
          </button>
          <button
            type="button"
            className="rounded-md px-2 py-1 text-xs text-[var(--esi-text-muted)] hover:bg-white/[0.06] hover:text-[var(--esi-text)]"
            onClick={onKeepAll}
          >
            Keep All
          </button>
          <button
            type="button"
            className="rounded-md bg-[var(--esi-surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--esi-text)] ring-1 ring-white/[0.08] hover:bg-white/[0.08]"
            onClick={() => onReview?.()}
            title="Review attachments before commit"
          >
            Review
          </button>
          {echoControl}
        </div>
      </div>

      <div className="relative px-2 pt-2">
        {contextThumb ? (
          <div className="absolute left-4 top-4 z-[1] h-10 w-10 overflow-hidden rounded-md border border-[var(--esi-border)] bg-[var(--esi-bg)]">
            {contextThumb}
          </div>
        ) : null}
        <div className={contextThumb ? "pl-14" : ""}>{children}</div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{footerLeft}</div>
        <div className="flex shrink-0 items-center gap-1">{footerRight}</div>
      </div>

      {usageHint ? (
        <p className="border-t border-white/[0.04] px-3 py-2 text-[11px] text-[var(--esi-text-muted)]">
          {usageHint}
        </p>
      ) : null}
    </div>
  );
}
