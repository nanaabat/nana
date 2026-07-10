"use client";

import { useRef, useState } from "react";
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
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File | null) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      setMediaKind("photo"); // preview placeholder; API detects pdf
    } else {
      setMediaKind(file.type.startsWith("video/") ? "video" : "photo");
    }
  }

  async function submit() {
    const trimmed = caption.trim();
    const file = fileRef.current?.files?.[0] ?? null;
    if (!trimmed && !previewUrl && !file) return;

    await onPost({
      kind: previewUrl || file ? "media" : "live",
      visibility,
      caption: trimmed || (visibility === "public" ? "Live moment" : "Behind the scenes"),
      projectId: projectId || undefined,
      file,
      previewUrl,
    });

    setCaption("");
    setProjectId("");
    setPreviewUrl(null);
    setMediaKind(null);
    if (fileRef.current) fileRef.current.value = "";
  }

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
          accept="image/*,video/*,application/pdf,.pdf"
          className="sr-only"
          id={`moment-file-${visibility}`}
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
        <label htmlFor={`moment-file-${visibility}`} className="esi-feed__composer-btn">
          Image / video / PDF
        </label>

        {projects.length > 0 ? (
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

        <button type="button" className="esi-feed__composer-post" onClick={submit}>
          Post moment
        </button>
      </div>
    </section>
  );
}
