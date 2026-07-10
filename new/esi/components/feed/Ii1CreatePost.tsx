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

type StepDraft = { id: string; label: string };

export function Ii1CreatePost() {
  const router = useRouter();
  const [aspect, setAspect] = useState<Ii1Aspect>("portrait");
  const [kind, setKind] = useState<Ii1MediaKind>("image");
  const [caption, setCaption] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [steps, setSteps] = useState<StepDraft[]>([
    { id: "s1", label: "SKETCH" },
    { id: "s2", label: "BUILD" },
    { id: "s3", label: "COMPLETE" },
  ]);
  const [btsNote, setBtsNote] = useState("Add BTS options per timestamp after you post.");
  const [posted, setPosted] = useState(false);

  const aspectMeta = useMemo(() => ASPECTS.find((a) => a.id === aspect)!, [aspect]);

  function onFile(file: File | null) {
    if (!file) return;
    setFileName(file.name);
    const url = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  }

  function addStep() {
    setSteps((prev) => [
      ...prev,
      { id: `s${prev.length + 1}`, label: `STEP ${prev.length + 1}` },
    ]);
  }

  function publish() {
    setPosted(true);
    window.setTimeout(() => router.push("/explore"), 1200);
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
          <label
            className={`ii1-create__drop ii1-create__drop--${aspect}`}
            style={{ aspectRatio: aspect === "portrait" ? "4 / 5" : aspect === "story" ? "9 / 16" : "16 / 9" }}
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="" className="ii1-create__preview" />
            ) : (
              <span className="ii1-create__drop-copy">
                Drop finished design
                <small>{kind.toUpperCase()} · {aspectMeta.label}</small>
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
              placeholder="What became — and what you want people to scrub."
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
                setBtsNote("BTS slots ready — each stamp can hold studio / Timorph options.")
              }
            >
              Attach BTS options
            </button>
          </div>

          <div className="ii1-create__actions">
            <button
              type="button"
              className="ii1-create__publish"
              onClick={publish}
              disabled={posted}
            >
              {posted ? "Posted · opening feed…" : "Share to II.I"}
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
