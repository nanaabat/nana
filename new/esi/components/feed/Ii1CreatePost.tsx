"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Ii1Aspect, Ii1MediaKind } from "@/lib/morpho/post-formats";

const ASPECTS: { id: Ii1Aspect; label: string; ratio: string }[] = [
  { id: "portrait", label: "Portrait", ratio: "4:5" },
  { id: "landscape", label: "Landscape", ratio: "16:9" },
  { id: "story", label: "Story", ratio: "9:16" },
];

const KINDS: { id: Ii1MediaKind; label: string }[] = [
  { id: "image", label: "Image" },
  { id: "video", label: "Video" },
  { id: "pdf", label: "PDF" },
];

type StepDraft = { id: string; label: string };

export function Ii1CreatePost() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [aspect, setAspect] = useState<Ii1Aspect>("portrait");
  const [kind, setKind] = useState<Ii1MediaKind>("image");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [steps, setSteps] = useState<StepDraft[]>([
    { id: "s1", label: "SKETCH" },
    { id: "s2", label: "BUILD" },
    { id: "s3", label: "COMPLETE" },
  ]);
  const [btsNote, setBtsNote] = useState(
    "Stamps are saved with the post. Face media inherits your main design until you add BTS variants.",
  );
  const [posted, setPosted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const aspectMeta = useMemo(() => ASPECTS.find((a) => a.id === aspect)!, [aspect]);

  function onFile(next: File | null) {
    if (!next) return;
    setFile(next);
    setFileName(next.name);
    const url = URL.createObjectURL(next);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  }

  function openLibrary() {
    fileRef.current?.click();
  }

  function addStep() {
    setSteps((prev) => [
      ...prev,
      { id: `s${prev.length + 1}`, label: `STEP ${prev.length + 1}` },
    ]);
  }

  async function publish() {
    const text = caption.trim();
    if (!text) {
      setError("Caption is required");
      return;
    }
    setPublishing(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("caption", text);
      form.set("visibility", "public");
      form.set("kind", "media");
      if (file) form.set("file", file);
      const process = steps
        .map((s) => ({ label: s.label.trim() }))
        .filter((s) => s.label.length > 0);
      if (process.length > 0) {
        form.set("process", JSON.stringify(process));
      }

      const res = await fetch("/api/moments", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push("/login?next=/explore/create");
        return;
      }
      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Could not publish");
      }
      setPosted(true);
      const next =
        typeof window !== "undefined" && window.location.pathname.startsWith("/portfolio")
          ? "/dashboard"
          : "/explore";
      window.setTimeout(() => {
        router.push(next);
        router.refresh();
      }, 900);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed");
      setPublishing(false);
    }
  }

  return (
    <section className="ii1-create" aria-label="Create post">
      <header className="ii1-create__head">
        <h1 className="ii1-create__title">New post</h1>
        <p className="ii1-create__lede">
          Pick aspect, drop the finished design, then line up process stamps. BTS options attach to
          each timestamp.
        </p>
      </header>

      <div className="ii1-create__grid">
        <div className="ii1-create__stage">
          <p className="ii1-create__label">Main · {aspectMeta.ratio}</p>
          <button
            type="button"
            className={`ii1-create__drop ii1-create__drop--${aspect}`}
            style={{
              aspectRatio: aspect === "portrait" ? "4 / 5" : aspect === "story" ? "9 / 16" : "16 / 9",
            }}
            aria-label="Add media from library"
            onClick={openLibrary}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              onFile(e.dataTransfer.files?.[0] ?? null);
            }}
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="" className="ii1-create__preview" />
            ) : (
              <span className="ii1-create__drop-copy">
                Drop finished design
                <small>
                  {kind.toUpperCase()} · {aspectMeta.label}
                </small>
              </span>
            )}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={kind === "video" ? "video/*" : kind === "pdf" ? "application/pdf" : "image/*"}
            className="ii1-create__file"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
          {fileName ? <p className="ii1-create__file-name">{fileName}</p> : null}
        </div>

        <div className="ii1-create__form">
          <fieldset className="ii1-create__fieldset">
            <legend>Aspect</legend>
            <div className="ii1-create__chips">
              {ASPECTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`ii1-create__chip${aspect === a.id ? " is-active" : ""}`}
                  onClick={() => setAspect(a.id)}
                >
                  {a.label}
                  <span>{a.ratio}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="ii1-create__fieldset">
            <legend>Media</legend>
            <div className="ii1-create__chips">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  className={`ii1-create__chip${kind === k.id ? " is-active" : ""}`}
                  onClick={() => setKind(k.id)}
                >
                  {k.label}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="ii1-create__field">
            <span>Caption</span>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="What became, and what you want people to scrub."
            />
          </label>

          <div className="ii1-create__process">
            <div className="ii1-create__process-head">
              <p>Process stamps</p>
              <button type="button" className="ii1-create__link" onClick={addStep}>
                Add stamp
              </button>
            </div>
            <ol className="ii1-create__stamps">
              {steps.map((s, i) => (
                <li key={s.id}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <input
                    value={s.label}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((x) => (x.id === s.id ? { ...x, label: e.target.value } : x)),
                      )
                    }
                  />
                </li>
              ))}
            </ol>
            <p className="ii1-create__hint">{btsNote}</p>
            <button
              type="button"
              className="ii1-create__link"
              onClick={() =>
                setBtsNote(
                  "Stamps save with this post. Extra BTS media per stamp can be added when you upload variants (face inherits your main design).",
                )
              }
            >
              About BTS options
            </button>
          </div>

          {error ? <p className="ii1-profile__error">{error}</p> : null}

          <div className="ii1-create__actions">
            <button
              type="button"
              className="ii1-create__publish"
              onClick={() => void publish()}
              disabled={posted || publishing}
            >
              {posted ? "Posted · opening profile…" : publishing ? "Publishing…" : "Share to II.I"}
            </button>
            <button type="button" className="ii1-create__cancel" onClick={() => router.push("/explore")}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
