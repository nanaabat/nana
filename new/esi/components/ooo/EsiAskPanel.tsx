"use client";

import { useEffect, useRef, useState } from "react";
import { useOooSessionOptional } from "@/components/ooo/OooSessionProvider";
import { OOO_MVP1_SHIP } from "@/lib/ooo/mvp1-ship";
import {
  readStoredEngineProfileId,
  ESI_GLOBAL_VAULT_ID,
} from "@/lib/ooo/client-storage";

type EsiAskPanelProps = {
  open: boolean;
  onClose: () => void;
  projectId?: string;
};

/**
 * Ask the project placeholder until Step 5 (AI over Chronicle).
 * Opens from the memory control bar or Chronicle header.
 */
export function EsiAskPanel({ open, onClose, projectId = ESI_GLOBAL_VAULT_ID }: EsiAskPanelProps) {
  const ctx = useOooSessionOptional();
  const session = ctx?.session ?? null;
  const getProfile = ctx?.getProfile ?? (() => undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [profileLabel, setProfileLabel] = useState("Echo");

  useEffect(() => {
    if (!session) return;
    const id =
      readStoredEngineProfileId(projectId) ?? session.default_engine_profile_id;
    setProfileLabel(getProfile(id)?.label ?? "Echo");
  }, [open, projectId, session, getProfile]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="esi-ask-panel fixed left-1/2 top-[12%] z-[200] w-[min(480px,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-0 text-[var(--esi-text)] shadow-2xl backdrop:bg-black/60"
      onClose={onClose}
      aria-labelledby="esi-ask-title"
    >
      <div className="border-b border-[var(--esi-border)] px-5 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--esi-text-muted)]">
          Ask · Chronicle
        </p>
        <h2 id="esi-ask-title" className="mt-1 text-lg font-semibold">
          Ask your project
        </h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          {OOO_MVP1_SHIP.label} · Chronicle AI is off by default (no LLM, tools, or RAG). Engine:{" "}
          <strong className="text-[var(--esi-text)]">{profileLabel}</strong>
        </p>
      </div>

      <div className="px-5 py-4">
        <label className="block text-xs font-medium text-[var(--esi-text-muted)]" htmlFor="esi-ask-input">
          Question (preview)
        </label>
        <textarea
          id="esi-ask-input"
          rows={3}
          disabled
          placeholder="What changed between v2 and v5? Why did we move the massing?"
          className="mt-2 w-full resize-none rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-sm text-[var(--esi-text-muted)] placeholder:text-[var(--esi-text-muted)]/70"
        />
        <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
          Use the Time machine dial and Chronicle Timeline today. Ask over memory stays disabled until
          prompt/data isolation and tool allowlists ship.
        </p>
      </div>

      <div className="flex justify-end gap-2 border-t border-[var(--esi-border)] px-5 py-3">
        <button
          type="button"
          className="rounded-lg px-3 py-1.5 text-sm text-[var(--esi-text-muted)] hover:bg-white/[0.06]"
          onClick={onClose}
        >
          Close
        </button>
        <button
          type="button"
          disabled
          className="cursor-not-allowed rounded-lg bg-[var(--esi-accent)]/40 px-3 py-1.5 text-sm font-medium text-white/70"
          title="Coming soon"
        >
          Ask (soon)
        </button>
      </div>
    </dialog>
  );
}
