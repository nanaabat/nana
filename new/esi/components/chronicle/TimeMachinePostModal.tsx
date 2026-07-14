"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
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
  /** Full vault timeline so Explore gets a scrubable / playable process. */
  frames?: PublicChronicleFrame[];
};

const AUDIENCES: { id: MomentAudience; label: string; hint: string }[] = [
  { id: "everyone", label: "Everyone", hint: "On Explore for anyone" },
  { id: "followers", label: "Followers", hint: "People who follow you" },
  { id: "friends", label: "Friends", hint: "People you marked as friend" },
];

const MAX_PROCESS_STEPS = 24;

function sampleFrames(frames: PublicChronicleFrame[]): PublicChronicleFrame[] {
  const withVisual = frames.filter(
    (f) => f.previewUrl && (f.previewKind === "image" || f.previewKind === "video"),
  );
  const source = withVisual.length >= 2 ? withVisual : frames;
  if (source.length <= MAX_PROCESS_STEPS) return source;
  const out: PublicChronicleFrame[] = [];
  for (let i = 0; i < MAX_PROCESS_STEPS; i++) {
    const idx = Math.round((i * (source.length - 1)) / (MAX_PROCESS_STEPS - 1));
    out.push(source[idx]!);
  }
  return out;
}

/** Downscale a preview so stamps fit Explore without huge base64 payloads. */
async function compressPreviewToDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size <= 0) return null;
    if (!blob.type.startsWith("image/")) {
      // Videos stay as URL only if tiny - skip otherwise (process stamps prefer images).
      return null;
    }
    const bitmap = await createImageBitmap(blob);
    const maxEdge = 720;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.72);
  } catch {
    return null;
  }
}

/** Post the full Time Machine process (beginning → end) to ii.1 / Explore. */
export function TimeMachinePostModal({
  open,
  onClose,
  projectId,
  projectTitle,
  momentLabel,
  previewUrl,
  previewKind,
  stateId,
  frames = [],
}: TimeMachinePostModalProps) {
  const processFrames = useMemo(() => sampleFrames(frames), [frames]);
  const stepCount = processFrames.length;

  const defaultCaption = useMemo(() => {
    if (stepCount > 1) {
      return `Process · ${projectTitle} (${stepCount} moments)`.slice(0, 480);
    }
    const label = momentLabel.trim() || "OOO History moment";
    return `${label} · ${projectTitle}`.slice(0, 480);
  }, [momentLabel, projectTitle, stepCount]);

  const [caption, setCaption] = useState(defaultCaption);
  const [audience, setAudience] = useState<MomentAudience>("everyone");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneHref, setDoneHref] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCaption(defaultCaption);
    setAudience("everyone");
    setError(null);
    setDoneHref(null);
    setLoading(false);
    setProgress(null);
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
    setProgress(stepCount > 1 ? `Packing ${stepCount} process steps…` : "Posting…");
    try {
      const form = new FormData();
      form.set("caption", text);
      form.set("visibility", audienceToVisibility(audience));
      form.set("kind", "media");
      form.set("projectId", projectId);
      if (stateId) form.set("stateId", stateId);

      const processDrafts: Array<{
        label: string;
        faceMediaUrl?: string;
        faceMediaKind?: "photo" | "video";
      }> = [];

      for (let i = 0; i < processFrames.length; i++) {
        const frame = processFrames[i]!;
        setProgress(`Packing step ${i + 1} of ${processFrames.length}…`);
        const label = (frame.label || `v${String(i + 1).padStart(2, "0")}`).slice(0, 64);
        let faceMediaUrl: string | undefined;
        let faceMediaKind: "photo" | "video" | undefined;
        if (frame.previewUrl && frame.previewKind === "image") {
          const dataUrl = await compressPreviewToDataUrl(frame.previewUrl);
          if (dataUrl) {
            faceMediaUrl = dataUrl;
            faceMediaKind = "photo";
          }
        }
        processDrafts.push({ label, faceMediaUrl, faceMediaKind });
      }

      // Prefer packed process so Explore can scrub + animate end-to-end.
      if (processDrafts.length > 0) {
        form.set("process", JSON.stringify(processDrafts));
      }

      // Cover image = last visual step (or current scrub preview).
      const cover =
        [...processDrafts].reverse().find((d) => d.faceMediaUrl)?.faceMediaUrl ??
        (previewUrl && previewKind === "image"
          ? await compressPreviewToDataUrl(previewUrl)
          : null);
      if (cover?.startsWith("data:")) {
        const res = await fetch(cover);
        const blob = await res.blob();
        if (blob.size > 0 && blob.size < 2.5 * 1024 * 1024) {
          form.set("file", new File([blob], "tm-process-cover.jpg", { type: "image/jpeg" }));
        }
      }

      setProgress("Publishing to ii.1…");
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
      setProgress(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Post failed");
      setProgress(null);
    } finally {
      setLoading(false);
    }
  }

  const imagePreviews = processFrames.filter((f) => f.previewUrl && f.previewKind === "image");
  const coverPreview =
    imagePreviews[imagePreviews.length - 1]?.previewUrl ??
    (previewKind === "image" ? previewUrl : null);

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
            Publishes the whole vault process (beginning to end). People on Explore can scrub and watch
            it play, then love, save, share, or repost.
          </p>
        </div>

        <div className="flex flex-col gap-4 p-6">
          {coverPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverPreview}
              alt=""
              className="max-h-40 w-full rounded-lg object-cover border border-[var(--esi-border-subtle)]"
            />
          ) : null}

          <p className="text-sm text-[var(--esi-text-muted)]">
            {stepCount > 1
              ? `${stepCount} process steps from this vault will ship with the post.`
              : "Only one previewable moment yet. Connect more History frames for a fuller scrub."}
          </p>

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

          {progress ? <p className="text-sm text-[var(--esi-text-muted)]">{progress}</p> : null}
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
              {loading ? "Posting…" : "Post process"}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
