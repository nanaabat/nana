"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { MomentAudience } from "@/types/profile";
import { audienceToVisibility } from "@/types/profile";

export type TimeMachinePostModalProps = {
  open: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  momentLabel: string;
  previewUrl?: string | null;
  previewKind?: "image" | "video" | null;
  stateId?: string | null;
};

const AUDIENCES: { id: MomentAudience; label: string; hint: string }[] = [
  { id: "everyone", label: "Everyone", hint: "On Explore for anyone" },
  { id: "followers", label: "Followers", hint: "People who follow you" },
  { id: "friends", label: "Friends", hint: "People you marked as friend" },
];

/** Post the scrubbed Time Machine moment to ii.1 / Explore. */
export function TimeMachinePostModal({
  open,
  onClose,
  projectId,
  projectTitle,
  momentLabel,
  previewUrl,
  previewKind,
  stateId,
}: TimeMachinePostModalProps) {
  const defaultCaption = useMemo(() => {
    const label = momentLabel.trim() || "OOO History moment";
    return `${label} · ${projectTitle}`.slice(0, 480);
  }, [momentLabel, projectTitle]);

  const [caption, setCaption] = useState(defaultCaption);
  const [audience, setAudience] = useState<MomentAudience>("everyone");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneHref, setDoneHref] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCaption(defaultCaption);
    setAudience("everyone");
    setError(null);
    setDoneHref(null);
    setLoading(false);
  }, [open, defaultCaption]);

  if (!open) return null;

  async function submit() {
    const text = caption.trim();
    if (!text) {
      setError("Add a short caption.");
      return;
    }
    setLoading(true);
    setError(null);
    setDoneHref(null);
    try {
      const form = new FormData();
      form.set("caption", text);
      form.set("visibility", audienceToVisibility(audience));
      form.set("kind", previewUrl ? "media" : "live");
      form.set("projectId", projectId);
      if (stateId) form.set("stateId", stateId);

      if (previewUrl && previewKind === "image") {
        try {
          const res = await fetch(previewUrl, { credentials: "include" });
          if (res.ok) {
            const blob = await res.blob();
            if (blob.size > 0 && blob.size < 2 * 1024 * 1024) {
              form.set("file", new File([blob], "tm-moment.jpg", { type: blob.type || "image/jpeg" }));
            }
          }
        } catch {
          /* caption-only post still works */
        }
      }

      const postRes = await fetch("/api/moments", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const json = (await postRes.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        moment?: { id: string };
      };
      if (!postRes.ok) {
        throw new Error(json.message || json.error || `Post failed (${postRes.status})`);
      }
      setDoneHref(audience === "everyone" ? "/explore" : "/explore/profile");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Post failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tm-post-ii1-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] shadow-2xl">
        <div className="border-b border-[var(--esi-border)] p-6">
          <h2 id="tm-post-ii1-title" className="text-xl font-semibold text-[var(--esi-text)]">
            Post to ii.1
          </h2>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Share this Time Machine moment on Explore. Choose who can see it.
          </p>
        </div>

        <div className="flex flex-col gap-4 p-6">
          {previewUrl && previewKind === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt=""
              className="max-h-40 w-full rounded-lg object-cover border border-[var(--esi-border-subtle)]"
            />
          ) : null}

          <label className="block text-sm text-[var(--esi-text-muted)]" htmlFor="tm-post-caption">
            Caption
          </label>
          <textarea
            id="tm-post-caption"
            className="min-h-[88px] w-full rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] px-3 py-2 text-[var(--esi-text)]"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={500}
            disabled={loading || Boolean(doneHref)}
          />

          <fieldset className="space-y-2">
            <legend className="text-sm text-[var(--esi-text-muted)]">Audience</legend>
            <div className="flex flex-wrap gap-2">
              {AUDIENCES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={loading || Boolean(doneHref)}
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    audience === a.id
                      ? "border-[var(--esi-accent)] bg-[var(--esi-accent)] text-[var(--esi-on-accent)]"
                      : "border-[var(--esi-border)] bg-[var(--esi-surface)] text-[var(--esi-text)]"
                  }`}
                  title={a.hint}
                  onClick={() => setAudience(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-[var(--esi-text-muted)]">
              {AUDIENCES.find((a) => a.id === audience)?.hint}
            </p>
          </fieldset>

          {error ? <p className="text-sm text-[var(--esi-text)] opacity-90">{error}</p> : null}
          {doneHref ? (
            <p className="text-sm text-[var(--esi-text)]">
              Posted.{" "}
              <a href={doneHref} className="underline text-[var(--esi-accent)]">
                Open Explore
              </a>
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--esi-border)] p-4">
          <Button type="button" variant="ghost" disabled={loading} onClick={onClose}>
            {doneHref ? "Close" : "Cancel"}
          </Button>
          {!doneHref ? (
            <Button type="button" disabled={loading} onClick={() => void submit()}>
              {loading ? "Posting…" : "Post"}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
