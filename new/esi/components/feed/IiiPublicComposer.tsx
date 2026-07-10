"use client";

import { useRef, useState } from "react";
import type { PostMomentInput } from "@/hooks/useEsiProfile";
import type { IiiViewRatio, MomentVisibility } from "@/types/profile";

type IiiPublicComposerProps = {
  visibility?: MomentVisibility;
  projects: { id: string; title: string }[];
  onPost: (input: PostMomentInput) => void | Promise<void>;
};

/**
 * Free II.I public Timorph — image, video, or PDF booklet into a locked frame.
 */
export function IiiPublicComposer({
  visibility = "public",
  projects,
  onPost,
}: IiiPublicComposerProps) {
  const [caption, setCaption] = useState("");
  const [projectId, setProjectId] = useState("");
  const [viewRatio, setViewRatio] = useState<IiiViewRatio>("landscape");
  const [lane, setLane] = useState<"media" | "behind">("media");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<"photo" | "video" | "pdf" | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File | null) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      setMediaKind("pdf");
    } else if (file.type.startsWith("video/")) {
      setMediaKind("video");
    } else {
      setMediaKind("photo");
    }
  }

  async function submit() {
    const trimmed = caption.trim();
    const file = fileRef.current?.files?.[0] ?? null;
    if (!trimmed && !previewUrl && !file) return;
    setBusy(true);
    try {
      await onPost({
        kind: lane === "behind" ? "behind" : previewUrl || file ? "media" : "live",
        visibility,
        caption: trimmed || (mediaKind === "pdf" ? "Booklet" : "On the Morphline"),
        projectId: projectId || undefined,
        file,
        previewUrl,
        viewRatio,
      });
      setCaption("");
      setProjectId("");
      setPreviewUrl(null);
      setMediaKind(null);
      if (fileRef.current) fileRef.current.value = "";
    } finally {
      setBusy(false);
    }
  }

  const previewClass =
    viewRatio === "story"
      ? "iii-composer__preview iii-composer__preview--story"
      : viewRatio === "portrait"
        ? "iii-composer__preview iii-composer__preview--portrait"
        : "iii-composer__preview";

  return (
    <section className="iii-composer" aria-label="Timorph to II.I">
      <p className="iii-composer__label">Timorph · free public Morphline</p>
      <textarea
        className="iii-composer__input"
        rows={3}
        placeholder="What are you making? Add a photo, clip, or PDF booklet."
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
      />

      {previewUrl ? (
        <div className={previewClass}>
          {mediaKind === "video" ? (
            <video src={previewUrl} controls className="iii-composer__media" />
          ) : mediaKind === "pdf" ? (
            <div className="iii-composer__pdf">PDF booklet</div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="" className="iii-composer__media" />
          )}
        </div>
      ) : null}

      <div className="iii-composer__row">
        <button
          type="button"
          className={`iii-composer__chip${viewRatio === "landscape" ? " is-on" : ""}`}
          onClick={() => setViewRatio("landscape")}
        >
          1.91:1
        </button>
        <button
          type="button"
          className={`iii-composer__chip${viewRatio === "portrait" ? " is-on" : ""}`}
          onClick={() => setViewRatio("portrait")}
        >
          4:5
        </button>
        <button
          type="button"
          className={`iii-composer__chip${viewRatio === "story" ? " is-on" : ""}`}
          onClick={() => setViewRatio("story")}
        >
          9:16
        </button>
      </div>

      <div className="iii-composer__row">
        <button
          type="button"
          className={`iii-composer__chip${lane === "media" ? " is-on" : ""}`}
          onClick={() => setLane("media")}
        >
          Process
        </button>
        <button
          type="button"
          className={`iii-composer__chip${lane === "behind" ? " is-on" : ""}`}
          onClick={() => setLane("behind")}
        >
          Behind
        </button>
      </div>

      <div className="iii-composer__row">
        <label className="iii-composer__file">
          Image / video / PDF
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*,application/pdf,.pdf"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {projects.length > 0 ? (
          <select
            className="iii-composer__select"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            aria-label="Link time machine vault"
          >
            <option value="">Link time machine</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        ) : null}

        <button type="button" className="iii-composer__post" onClick={() => void submit()} disabled={busy}>
          {busy ? "Posting…" : "Timorph it"}
        </button>
      </div>
    </section>
  );
}
