"use client";

import { useEffect, useRef, useState } from "react";
import type { PostMomentInput } from "@/hooks/useEsiProfile";
import type { MomentVisibility } from "@/types/profile";

type MomentComposerProps = {
  visibility: MomentVisibility;
  projects: { id: string; title: string }[];
  onPost: (input: PostMomentInput) => void | Promise<void>;
};

export function MomentComposer({ visibility, projects, onPost }: MomentComposerProps) {
  const [caption, setCaption] = useState("");
  const [projectId, setProjectId] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<"photo" | "video" | null>(null);
  const [cadAllowed, setCadAllowed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/ii1/cad-attach", { credentials: "include" });
        const data = (await res.json().catch(() => ({}))) as { allowed?: unknown };
        if (!cancelled) setCadAllowed(Boolean(data.allowed));
      } catch {
        if (!cancelled) setCadAllowed(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleFile(file: File | null) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setMediaKind(file.type.startsWith("video/") ? "video" : "photo");
    setError(null);
  }

  async function submit() {
    const trimmed = caption.trim();
    const file = fileRef.current?.files?.[0] ?? null;
    if (!trimmed && !previewUrl && !file) return;

    const hasMedia = Boolean(previewUrl || file);
    const wantsCad = Boolean(projectId);
    if (!hasMedia && !cadAllowed) {
      setError("Add a photo or video. Live and CAD posts need a paid plan.");
      return;
    }
    if (wantsCad && !cadAllowed) {
      setError("CAD posts need a paid plan.");
      return;
    }

    await onPost({
      kind: hasMedia ? "media" : "live",
      visibility,
      caption: trimmed || (visibility === "public" ? "Live moment" : "Behind the scenes"),
      projectId: cadAllowed ? projectId || undefined : undefined,
      file,
      previewUrl,
    });

    setCaption("");
    setProjectId("");
    setPreviewUrl(null);
    setMediaKind(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const showVaults = cadAllowed && projects.length > 0;

  return (
    <section className="esi-feed__composer" aria-label="Share a moment">
      <p className="esi-feed__composer-label">
        {visibility === "public" ? "Share to your public feed" : "Save a private studio moment"}
      </p>

      <textarea
        className="esi-feed__composer-input"
        rows={3}
        placeholder={
          visibility === "public"
            ? "What are you building right now? Add a photo or clip of you in the work."
            : "Notes, setup shots, or vault progress only you see this."
        }
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
      />

      {previewUrl ? (
        <div className="esi-feed__composer-preview">
          {mediaKind === "video" ? (
            <video src={previewUrl} controls className="esi-feed__composer-media" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="" className="esi-feed__composer-media" />
          )}
        </div>
      ) : null}

      <div className="esi-feed__composer-actions">
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*"
          className="esi-feed__composer-file"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          className="esi-feed__composer-btn"
          onClick={() => fileRef.current?.click()}
        >
          Photo / video
        </button>

        {showVaults ? (
          <select
            className="esi-feed__composer-select"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            aria-label="Link vault"
          >
            <option value="">Link vault (optional)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        ) : null}

        <button type="button" className="esi-feed__composer-post" onClick={() => void submit()}>
          Post moment
        </button>
      </div>
      {error ? <p className="esi-feed__composer-error">{error}</p> : null}
    </section>
  );
}
