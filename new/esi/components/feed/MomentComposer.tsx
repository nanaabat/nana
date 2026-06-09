"use client";

import { useRef, useState } from "react";
import type { MomentVisibility, ProfileMoment } from "@/types/profile";

type MomentComposerProps = {
  visibility: MomentVisibility;
  projects: { id: string; title: string }[];
  onPost: (moment: ProfileMoment) => void;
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
    setMediaKind(file.type.startsWith("video/") ? "video" : "photo");
  }

  function submit() {
    const trimmed = caption.trim();
    if (!trimmed && !previewUrl) return;

    const project = projects.find((p) => p.id === projectId);
    onPost({
      id: `moment-${Date.now()}`,
      kind: previewUrl ? "media" : "live",
      visibility,
      caption: trimmed || (visibility === "public" ? "Live moment" : "Behind the scenes"),
      createdAt: new Date().toISOString(),
      projectId: project?.id,
      projectTitle: project?.title,
      mediaUrl: previewUrl ?? undefined,
      mediaKind: mediaKind ?? undefined,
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
            : "Notes, setup shots, or vault progress — only you see this."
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
          className="sr-only"
          id={`moment-file-${visibility}`}
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
        <label htmlFor={`moment-file-${visibility}`} className="esi-feed__composer-btn">
          Photo / video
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
