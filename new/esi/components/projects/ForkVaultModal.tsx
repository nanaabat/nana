"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ForkIcon } from "@/components/icons/ForkZipIcons";
import { DESIGN_LICENSES } from "@/lib/constants/project-create";
import { licenseRequiresForkAccept } from "@/lib/ooo/fork-package";

export type ForkVaultModalProps = {
  open: boolean;
  onClose: () => void;
  parentProjectId: string;
  parentTitle?: string;
  /** Scrubbed moment — default scope is to this point when set. */
  atStateId?: string | null;
  atEventId?: string | null;
  defaultTitle?: string;
  /** When set, caller handles navigation (receives tip_state_id for Open Exact / download). */
  onForked?: (projectId: string, tipStateId: string | null) => void;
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
  const [licenseKey, setLicenseKey] = useState<string | null>(null);
  const [isForeign, setIsForeign] = useState(false);
  const [licenseAccepted, setLicenseAccepted] = useState(false);
  const [canFork, setCanFork] = useState(true);
  const [tipHint, setTipHint] = useState<string | null>(null);
  const [tipFilename, setTipFilename] = useState<string | null>(null);
  const [tipReady, setTipReady] = useState(false);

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
    setLicenseAccepted(false);
    setLicenseKey(null);
    setIsForeign(false);
    setCanFork(true);
    setTipHint(null);
    setTipFilename(null);
    setTipReady(false);

    void (async () => {
      try {
        const res = await fetch(`/api/projects/${parentProjectId}/fork/gate`, {
          cache: "no-store",
          credentials: "include",
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          license?: string | null;
          is_foreign?: boolean;
          license_requires_accept?: boolean;
          can_fork?: boolean;
          tip_ready?: boolean;
          tip_filename?: string | null;
          open_exact_hint?: string;
        };
        if (!res.ok) {
          setError(data.error || `Cannot fork this vault (${res.status})`);
          setCanFork(false);
          return;
        }
        setLicenseKey(data.license ?? null);
        setIsForeign(Boolean(data.license_requires_accept || data.is_foreign));
        setCanFork(data.can_fork !== false);
        setTipReady(Boolean(data.tip_ready));
        setTipFilename(data.tip_filename ?? null);
        setTipHint(data.open_exact_hint ?? null);
        if (data.can_fork === false && data.open_exact_hint) {
          setError(data.open_exact_hint);
        }
      } catch {
        setError("Could not check fork access. Try again.");
        setCanFork(false);
      }
    })();
  }, [open, defaultTitle, parentTitle, hasPoint, parentProjectId]);

  const titleError = useMemo(() => {
    if (!title.trim()) return "Vault name is required.";
    if (title.trim().length < 2) return "Name is too short.";
    return undefined;
  }, [title]);

  const licenseLabel = useMemo(() => {
    if (!licenseKey) return null;
    return DESIGN_LICENSES.find((l) => l.value === licenseKey)?.label ?? licenseKey;
  }, [licenseKey]);

  const needsLicenseAccept = Boolean(
    isForeign && licenseRequiresForkAccept(licenseKey)
  );

  if (!open) return null;

  async function submit() {
    if (titleError) {
      setError(titleError);
      return;
    }
    if (!canFork) {
      setError(tipHint || "This vault cannot be forked yet (tip CAD required).");
      return;
    }
    if (needsLicenseAccept && !licenseAccepted) {
      setError("Accept the vault license to fork.");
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
        license_accepted: needsLicenseAccept ? licenseAccepted : undefined,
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
        fork?: { tip_state_id?: string | null };
      };
      if (!res.ok) {
        throw new Error(json.error || `Fork failed (${res.status})`);
      }
      const newId = json.project?.id;
      if (!newId) throw new Error("Fork succeeded but no project id returned");
      onClose();
      const tip = json.fork?.tip_state_id?.trim() || null;
      if (onForked) {
        onForked(newId, tip);
      } else {
        const q = new URLSearchParams({ forked: "1" });
        if (tip) q.set("tip", tip);
        router.push(`/projects/${newId}?${q.toString()}#chronicle`);
      }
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
      <div className="w-full max-w-lg rounded-2xl border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] shadow-2xl">
        <div className="border-b border-[var(--esi-border-subtle)] p-6">
          <h2 id="fork-vault-title" className="text-xl font-semibold text-[var(--esi-text)]">
            Fork vault
          </h2>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Creates your own vault with full History and tip CAD so you can open the same process on
            web, Desktop, or Rhino (Open Exact). Private forks still appear on your profile for you
            only.
          </p>
        </div>

        <div className="space-y-4 p-6">
          {tipHint ? (
            <div
              className="rounded-lg border border-[var(--esi-border-subtle)] bg-[var(--esi-bg)] px-3 py-2 text-sm text-[var(--esi-text)]"
              role="status"
            >
              {tipReady && tipFilename ? (
                <p>
                  Tip CAD: <span className="font-medium">{tipFilename}</span>. History + tip copy into
                  your fork.
                </p>
              ) : (
                <p>{tipHint}</p>
              )}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]" htmlFor="fork-title">
              Name *
            </label>
            <Input
              id="fork-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              disabled={loading || !canFork}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]" htmlFor="fork-desc">
              Description
            </label>
            <textarea
              id="fork-desc"
              className="w-full rounded-lg border border-[var(--esi-border-subtle)] bg-transparent px-3 py-2 text-sm text-[var(--esi-text)]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={350}
              rows={3}
              disabled={loading || !canFork}
              placeholder={parentTitle ? `Fork of ${parentTitle}` : "Optional"}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-[var(--esi-text-muted)]" htmlFor="fork-vis">
              Visibility
            </label>
            <select
              id="fork-vis"
              className="w-full rounded-lg border border-[var(--esi-border-subtle)] bg-transparent px-3 py-2 text-sm text-[var(--esi-text)]"
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as "private" | "unlisted" | "public")
              }
              disabled={loading || !canFork}
            >
              <option value="private">Private (you + your profile)</option>
              <option value="unlisted">Unlisted (link only)</option>
              <option value="public">Public (everyone on your profile)</option>
            </select>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm text-[var(--esi-text-muted)]">History to copy</legend>
            <label className="flex cursor-pointer items-start gap-2 text-sm text-[var(--esi-text)]">
              <input
                type="radio"
                name="fork-scope"
                checked={copyScope === "to_point"}
                disabled={loading || !hasPoint || !canFork}
                onChange={() => setCopyScope("to_point")}
              />
              <span>Up to selected moment{!hasPoint ? " (select a moment first)" : ""}</span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 text-sm text-[var(--esi-text)]">
              <input
                type="radio"
                name="fork-scope"
                checked={copyScope === "head"}
                disabled={loading || !canFork}
                onChange={() => setCopyScope("head")}
              />
              <span>Entire vault History</span>
            </label>
          </fieldset>

          {needsLicenseAccept && licenseLabel ? (
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--esi-border-subtle)] bg-[var(--esi-bg)] p-3 text-sm text-[var(--esi-text)]">
              <input
                type="checkbox"
                checked={licenseAccepted}
                disabled={loading || !canFork}
                onChange={(e) => setLicenseAccepted(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I accept the parent vault license: <strong>{licenseLabel}</strong>. The child vault
                will show Based on / Continued by credit.
              </span>
            </label>
          ) : null}

          {error ? <p className="text-sm text-[var(--esi-error)]">{error}</p> : null}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--esi-border-subtle)] p-4">
          <Button type="button" variant="ghost" disabled={loading} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={loading || Boolean(titleError) || !canFork}
            onClick={() => void submit()}
            className="inline-flex items-center gap-1.5"
          >
            {loading ? (
              "Forking…"
            ) : (
              <>
                <ForkIcon size={14} />
                <span>Fork</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
