"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export type ForkVaultModalProps = {
  open: boolean;
  onClose: () => void;
  parentProjectId: string;
  parentTitle?: string;
  /** Scrubbed moment — default scope is to this point when set. */
  atStateId?: string | null;
  atEventId?: string | null;
  defaultTitle?: string;
  onForked?: (projectId: string) => void;
};

export function ForkVaultModal({
  open,
  onClose,
  parentProjectId,
  parentTitle,
  atStateId,
  atEventId,
  defaultTitle,
  onForked,
}: ForkVaultModalProps) {
  const router = useRouter();
  const hasPoint = Boolean(atStateId?.trim() || atEventId?.trim());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">("private");
  const [copyScope, setCopyScope] = useState<"to_point" | "head">(hasPoint ? "to_point" : "head");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const base =
      defaultTitle?.trim() ||
      (parentTitle ? `${parentTitle}-fork` : "fork").replace(/\s+/g, "-").slice(0, 80);
    setTitle(base);
    setDescription("");
    setVisibility("private");
    setCopyScope(hasPoint ? "to_point" : "head");
    setError(null);
    setLoading(false);
  }, [open, defaultTitle, parentTitle, hasPoint]);

  const titleError = useMemo(() => {
    if (!title.trim()) return "Vault name is required.";
    if (title.trim().length < 2) return "Name is too short.";
    return undefined;
  }, [title]);

  if (!open) return null;

  async function submit() {
    if (titleError) {
      setError(titleError);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim() || undefined,
        visibility,
        copy_scope: copyScope,
      };
      if (copyScope === "to_point") {
        if (atStateId?.trim()) body.at_state_id = atStateId.trim();
        if (atEventId?.trim()) body.at_event_id = atEventId.trim();
      }
      const res = await fetch(`/api/projects/${parentProjectId}/fork`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        project?: { id: string };
      };
      if (!res.ok) {
        throw new Error(json.error || `Fork failed (${res.status})`);
      }
      const newId = json.project?.id;
      if (!newId) throw new Error("Fork succeeded but no project id returned");
      onClose();
      onForked?.(newId);
      router.push(`/projects/${newId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fork failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fork-vault-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] shadow-2xl">
        <div className="border-b border-[var(--esi-border)] p-6">
          <h2 id="fork-vault-title" className="text-xl font-semibold text-[var(--esi-text)]">
            Fork vault
          </h2>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Creates your own vault with OOO History copied in. Zip rejoins to the parent later.
          </p>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]" htmlFor="fork-title">
              Name *
            </label>
            <Input
              id="fork-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              disabled={loading}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]" htmlFor="fork-desc">
              Description
            </label>
            <textarea
              id="fork-desc"
              className="w-full rounded-lg border border-[var(--esi-border)] bg-transparent px-3 py-2 text-sm text-[var(--esi-text)]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={350}
              rows={3}
              disabled={loading}
              placeholder={parentTitle ? `Fork of ${parentTitle}` : "Optional"}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]" htmlFor="fork-vis">
              Visibility
            </label>
            <select
              id="fork-vis"
              className="w-full rounded-lg border border-[var(--esi-border)] bg-transparent px-3 py-2 text-sm text-[var(--esi-text)]"
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as "private" | "unlisted" | "public")
              }
              disabled={loading}
            >
              <option value="private">Private</option>
              <option value="unlisted">Unlisted</option>
              <option value="public">Public</option>
            </select>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm text-[var(--esi-text-muted)]">History to copy</legend>
            <label className="flex cursor-pointer items-start gap-2 text-sm text-[var(--esi-text)]">
              <input
                type="radio"
                name="fork-scope"
                checked={copyScope === "to_point"}
                disabled={loading || !hasPoint}
                onChange={() => setCopyScope("to_point")}
              />
              <span>
                Up to this moment
                {!hasPoint ? (
                  <span className="block text-xs text-[var(--esi-text-muted)]">
                    Scrub the timeline first to fork at a point.
                  </span>
                ) : null}
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 text-sm text-[var(--esi-text)]">
              <input
                type="radio"
                name="fork-scope"
                checked={copyScope === "head"}
                disabled={loading}
                onChange={() => setCopyScope("head")}
              />
              <span>Entire vault (all history)</span>
            </label>
          </fieldset>

          {error ? (
            <p className="text-sm text-red-400" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--esi-border)] p-6">
          <button
            type="button"
            className="rounded-lg border border-[var(--esi-border)] px-4 py-2 text-sm text-[var(--esi-text-muted)] opacity-60"
            disabled
            title="Zip rejoins your fork to the parent later"
          >
            Zip
          </button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void submit()} disabled={loading || Boolean(titleError)}>
              {loading ? "Forking…" : "Fork"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
