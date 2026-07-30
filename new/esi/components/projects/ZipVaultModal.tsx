"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ZipIcon } from "@/components/icons/ForkZipIcons";

export type ZipVaultModalProps = {
  open: boolean;
  onClose: () => void;
  /** Child (fork) project proposing rejoin. */
  childProjectId: string;
  childTitle?: string;
  parentTitle?: string;
  onProposed?: (zipId: string) => void;
};

/** Propose Zip: rejoin this fork's process back to the parent vault (Echo PR). */
export function ZipVaultModal({
  open,
  onClose,
  childProjectId,
  childTitle,
  parentTitle,
  onProposed,
}: ZipVaultModalProps) {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(`Zip · ${childTitle || "fork"}`.slice(0, 120));
    setNote("");
    setError(null);
    setDoneId(null);
    setLoading(false);
  }, [open, childTitle]);

  if (!open) return null;

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${childProjectId}/zips`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          note: note.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        zip?: { id: string };
      };
      if (!res.ok || !json.zip?.id) {
        throw new Error(json.error || `Zip failed (${res.status})`);
      }
      setDoneId(json.zip.id);
      onProposed?.(json.zip.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Zip failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zip-vault-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] shadow-2xl">
        <div className="border-b border-[var(--esi-border)] p-6">
          <h2 id="zip-vault-title" className="text-xl font-semibold text-[var(--esi-text)]">
            Zip to parent
          </h2>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Propose rejoining this fork into {parentTitle || "the parent vault"}. The parent can accept
            on Time Machine. Same idea as a pull request, for Echo History.
          </p>
        </div>

        <div className="flex flex-col gap-4 p-6">
          <label className="block text-sm text-[var(--esi-text-muted)]" htmlFor="zip-title">
            Title
          </label>
          <input
            id="zip-title"
            className="w-full rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] px-3 py-2 text-[var(--esi-text)]"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={loading || Boolean(doneId)}
            maxLength={120}
          />

          <label className="block text-sm text-[var(--esi-text-muted)]" htmlFor="zip-note">
            Note (optional)
          </label>
          <textarea
            id="zip-note"
            className="min-h-[72px] w-full rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] px-3 py-2 text-[var(--esi-text)]"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={loading || Boolean(doneId)}
            maxLength={500}
            placeholder="What changed on this fork that should rejoin?"
          />

          {error ? <p className="text-sm text-[var(--esi-text)] opacity-90">{error}</p> : null}
          {doneId ? (
            <p className="text-sm text-[var(--esi-text)]">
              Zip proposed. Open the parent vault on Time Machine to Accept or Decline.
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--esi-border)] p-4">
          <Button type="button" variant="ghost" disabled={loading} onClick={onClose}>
            {doneId ? "Close" : "Cancel"}
          </Button>
          {!doneId ? (
            <Button
              type="button"
              disabled={loading}
              onClick={() => void submit()}
              className="inline-flex items-center gap-1.5"
            >
              {loading ? (
                "Proposing…"
              ) : (
                <>
                  <ZipIcon size={14} />
                  <span>Propose Zip</span>
                </>
              )}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
