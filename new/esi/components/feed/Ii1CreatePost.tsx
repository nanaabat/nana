"use client";

import { useMemo, useState } from "react";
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

type EarlierStep = {
  id: string;
  label: string;
  file: File | null;
  previewUrl: string | null;
};

let stepSeq = 0;
function nextStepId(): string {
  stepSeq += 1;
  return `earlier-${stepSeq}`;
}

export function Ii1CreatePost() {
  const router = useRouter();
  const [aspect, setAspect] = useState<Ii1Aspect>("portrait");
  const [kind, setKind] = useState<Ii1MediaKind>("image");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [earlierSteps, setEarlierSteps] = useState<EarlierStep[]>([]);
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

  function addEarlierStep() {
    setEarlierSteps((prev) => [
      ...prev,
      { id: nextStepId(), label: "", file: null, previewUrl: null },
    ]);
  }

  function removeEarlierStep(id: string) {
    setEarlierSteps((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((s) => s.id !== id);
    });
  }

  function setEarlierStepLabel(id: string, label: string) {
    setEarlierSteps((prev) => prev.map((s) => (s.id === id ? { ...s, label } : s)));
  }

  function setEarlierStepFile(id: string, nextFile: File | null) {
    if (!nextFile) return;
    const url = URL.createObjectURL(nextFile);
    setEarlierSteps((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        if (s.previewUrl) URL.revokeObjectURL(s.previewUrl);
        return { ...s, file: nextFile, previewUrl: url };
      }),
    );
  }

  async function publish() {
    const text = caption.trim();
    if (!text) {
      setError("Caption is required");
      return;
    }
    const incompleteStep = earlierSteps.find(
      (s) => (s.label.trim() && !s.file) || (!s.label.trim() && s.file),
    );
    if (incompleteStep) {
      setError("Each earlier step needs both a photo and a label");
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

      const validSteps = earlierSteps.filter((s) => s.file && s.label.trim());
      if (validSteps.length > 0) {
        const drafts = [
          ...validSteps.map((s) => ({ label: s.label.trim() })),
          { label: "COMPLETE" },
        ];
        form.set("process", JSON.stringify(drafts));
        validSteps.forEach((s, i) => {
          if (s.file) form.set(`process_file_${i}`, s.file);
        });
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
          Pick aspect, drop the finished design, then optionally add earlier steps for the
          process rail. A single photo posts with no process shown.
        </p>
      </header>

      <div className="ii1-create__grid">
        <div className="ii1-create__stage">
          <p className="ii1-create__label">Main · {aspectMeta.ratio}</p>
          <label
            className={`ii1-create__drop ii1-create__drop--${aspect}`}
            style={{
              aspectRatio: aspect === "portrait" ? "4 / 5" : aspect === "story" ? "9 / 16" : "16 / 9",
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
            <input
              type="file"
              accept={kind === "video" ? "video/*" : kind === "pdf" ? "application/pdf" : "image/*"}
              className="ii1-create__file"
              onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            />
          </label>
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
              <p>Process (optional)</p>
              <button type="button" className="ii1-create__link" onClick={addEarlierStep}>
                Add earlier step
              </button>
            </div>
            {earlierSteps.length === 0 ? (
              <p className="ii1-create__hint">
                This post starts with no process stamps. Add an earlier step with its own photo
                if you want people to scrub back to what came before the design above.
              </p>
            ) : (
              <ol className="ii1-create__stamps ii1-create__stamps--photo">
                {earlierSteps.map((s, i) => (
                  <li key={s.id} className="ii1-create__stamp-row">
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    <label className="ii1-create__step-thumb">
                      {s.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={s.previewUrl} alt="" />
                      ) : (
                        <span className="ii1-create__step-thumb-empty">Photo</span>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="ii1-create__file"
                        onChange={(e) => setEarlierStepFile(s.id, e.target.files?.[0] ?? null)}
                      />
                    </label>
                    <input
                      value={s.label}
                      placeholder={`STEP ${i + 1}`}
                      onChange={(e) => setEarlierStepLabel(s.id, e.target.value)}
                    />
                    <button
                      type="button"
                      className="ii1-create__step-remove"
                      aria-label={`Remove step ${i + 1}`}
                      onClick={() => removeEarlierStep(s.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ol>
            )}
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
