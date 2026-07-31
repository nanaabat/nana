"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Ii1CameraCapture, type Ii1CameraMode } from "@/components/feed/Ii1CameraCapture";
import { MAX_MOMENT_MEDIA_BYTES } from "@/lib/media/form-file-data-url";
import {
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  type Ii1Aspect,
  type Ii1MediaKind,
} from "@/lib/morpho/post-formats";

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
  const [aspect, setAspect] = useState<Ii1Aspect>("portrait");
  const [kind, setKind] = useState<Ii1MediaKind>("image");
  const [caption, setCaption] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<Ii1CameraMode>("photo");
  const [steps, setSteps] = useState<StepDraft[]>([
    { id: "s1", label: "SKETCH" },
    { id: "s2", label: "BUILD" },
    { id: "s3", label: "COMPLETE" },
  ]);
  const [typeLabels, setTypeLabels] = useState<string[]>([""]);
  const [hint, setHint] = useState(
    "Steps are shared across type tracks (max 20). Types are free labels (max 3). Face media inherits your main design until you fill cells.",
  );
  const [posted, setPosted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const aspectMeta = useMemo(() => ASPECTS.find((a) => a.id === aspect)!, [aspect]);
  const primaryFile = files[0] ?? null;
  const isVideoFile = Boolean(
    primaryFile?.type.startsWith("video/") || (kind === "video" && previewUrl),
  );

  function onFiles(nextList: FileList | File[] | null, replace = false) {
    const incoming = nextList ? Array.from(nextList) : [];
    if (incoming.length === 0) return;
    for (const next of incoming) {
      if (next.size > MAX_MOMENT_MEDIA_BYTES) {
        setError(`Media must be under ${Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB.`);
        return;
      }
    }
    setError(null);
    setFiles((prev) => {
      const merged = replace ? incoming : [...prev, ...incoming];
      return merged.slice(0, 10);
    });
    const first = incoming[0]!;
    setFileName(
      incoming.length > 1 ? `${incoming.length} slides` : first.name,
    );
    if (first.type.startsWith("video/")) setKind("video");
    else if (first.type.startsWith("image/")) setKind("image");
    const url = URL.createObjectURL(first);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  }

  function onFile(next: File | null) {
    if (!next) return;
    onFiles([next], files.length === 0);
  }

  function openCamera(mode: Ii1CameraMode) {
    setCameraMode(mode);
    setKind(mode === "video" ? "video" : "image");
    setCameraOpen(true);
    setError(null);
  }

  function addStep() {
    setSteps((prev) => {
      if (prev.length >= II1_PROCESS_MAX_STEPS) return prev;
      return [...prev, { id: `s${prev.length + 1}`, label: `STEP ${prev.length + 1}` }];
    });
  }

  function addType() {
    setTypeLabels((prev) => {
      if (prev.length >= II1_PROCESS_MAX_TYPES) return prev;
      return [...prev, ""];
    });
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
      const totalBytes = files.reduce((n, f) => n + f.size, 0);
      if (totalBytes > MAX_MOMENT_MEDIA_BYTES) {
        throw new Error(
          `Media must be under ${Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB total so it can upload on this host.`,
        );
      }
      if (files.length === 1) {
        form.set("file", files[0]!);
      } else {
        for (const f of files) form.append("files", f);
      }
      const types = typeLabels.map((t) => t.trim()).filter(Boolean).slice(0, II1_PROCESS_MAX_TYPES);
      const process = steps
        .slice(0, II1_PROCESS_MAX_STEPS)
        .map((s) => ({
          label: s.label.trim(),
          ...(types.length > 0 ? { typeLabels: types } : {}),
        }))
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
      if (res.status === 413) {
        throw new Error(
          `Media is too large for upload (max ${Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB). Try a smaller photo or shorter clip.`,
        );
      }
      if (!res.ok) {
        const msg =
          (typeof data?.error === "string" && data.error) ||
          (typeof data?.message === "string" && data.message) ||
          "Could not publish";
        throw new Error(msg);
      }
      setPosted(true);
      const momentId =
        data?.moment?.id != null
          ? String(data.moment.id)
          : data?.data?.moment?.id != null
            ? String(data.data.moment.id)
            : "";
      const next =
        typeof window !== "undefined" && window.location.pathname.startsWith("/portfolio")
          ? "/dashboard"
          : momentId
            ? `/explore?posted=${encodeURIComponent(momentId)}`
            : "/explore";
      window.setTimeout(() => {
        router.push(next);
        router.refresh();
      }, 500);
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
          Take a photo or video, or upload up to 10 slides from your library (up to{" "}
          {Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB each). Matrix cap:{" "}
          {II1_PROCESS_MAX_TYPES} × {II1_PROCESS_MAX_STEPS}.
        </p>
      </header>

      <div className="ii1-create__grid">
        <div className="ii1-create__stage">
          <p className="ii1-create__label">
            Main · {aspectMeta.ratio}
            {files.length > 1 ? ` · ${files.length} slides` : ""}
          </p>
          <label
            className={`ii1-create__drop ii1-create__drop--${aspect}`}
            style={{
              aspectRatio: aspect === "portrait" ? "4 / 5" : aspect === "story" ? "9 / 16" : "16 / 9",
            }}
          >
            {previewUrl ? (
              isVideoFile ? (
                <video src={previewUrl} className="ii1-create__preview" controls playsInline muted />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="" className="ii1-create__preview" />
              )
            ) : (
              <span className="ii1-create__drop-copy">
                Drop finished design
                <small>
                  {kind.toUpperCase()} · {aspectMeta.label}
                </small>
              </span>
            )}
            <input
              type="file"
              multiple
              accept={kind === "video" ? "video/*" : kind === "pdf" ? "application/pdf" : "image/*,video/*"}
              className="ii1-create__file"
              onChange={(e) => onFiles(e.target.files, true)}
            />
          </label>
          <div className="ii1-create__capture-row">
            <button type="button" className="ii1-create__capture-btn" onClick={() => openCamera("photo")}>
              Camera photo
            </button>
            <button type="button" className="ii1-create__capture-btn" onClick={() => openCamera("video")}>
              Camera video
            </button>
            <label className="ii1-create__capture-btn ii1-create__capture-btn--file">
              Library
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                className="ii1-create__file"
                onChange={(e) => onFiles(e.target.files, files.length === 0)}
              />
            </label>
          </div>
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
              <p>Steps (time · max {II1_PROCESS_MAX_STEPS})</p>
              <button
                type="button"
                className="ii1-create__link"
                onClick={addStep}
                disabled={steps.length >= II1_PROCESS_MAX_STEPS}
              >
                Add step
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

            <div className="ii1-create__process-head" style={{ marginTop: "1rem" }}>
              <p>Types (tracks · max {II1_PROCESS_MAX_TYPES})</p>
              <button
                type="button"
                className="ii1-create__link"
                onClick={addType}
                disabled={typeLabels.length >= II1_PROCESS_MAX_TYPES}
              >
                Add type
              </button>
            </div>
            <ol className="ii1-create__stamps">
              {typeLabels.map((label, i) => (
                <li key={`t${i}`}>
                  <span>T{i + 1}</span>
                  <input
                    value={label}
                    placeholder={i === 0 ? "Primary track name" : "Optional track name"}
                    onChange={(e) =>
                      setTypeLabels((prev) =>
                        prev.map((x, idx) => (idx === i ? e.target.value : x)),
                      )
                    }
                  />
                </li>
              ))}
            </ol>

            <p className="ii1-create__hint">{hint}</p>
            <button
              type="button"
              className="ii1-create__link"
              onClick={() =>
                setHint(
                  "Shared steps align types in columns (t1s1 with t2s1). Play walks steps on the active type. Empty cells are skipped when scrubbing.",
                )
              }
            >
              About the process matrix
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
              {posted ? "Posted · opening feed…" : publishing ? "Publishing…" : "Share to II.I"}
            </button>
            <button type="button" className="ii1-create__cancel" onClick={() => router.push("/explore")}>
              Cancel
            </button>
          </div>
        </div>
      </div>

      <Ii1CameraCapture
        open={cameraOpen}
        mode={cameraMode}
        onClose={() => setCameraOpen(false)}
        onCapture={onFile}
      />
    </section>
  );
}
