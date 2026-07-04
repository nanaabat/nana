"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PublicChronicleScrubber } from "@/components/feed/PublicChronicleScrubber";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { formatRelativeTime } from "@/lib/utils/format";

type Props = {
  projectId: string;
  projectTitle?: string;
};

function ViewportContent({ frame, versionLabel }: { frame: PublicChronicleFrame; versionLabel: string }) {
  if (frame.previewUrl && frame.previewKind === "video") {
    return (
      <video
        key={frame.stateId}
        src={frame.previewUrl}
        className="esi-tm-machine__project-img"
        muted
        playsInline
        autoPlay
        loop
      />
    );
  }

  if (frame.previewUrl && frame.previewKind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={frame.stateId} src={frame.previewUrl} alt={frame.label} className="esi-tm-machine__project-img" />
    );
  }

  const ext = frame.ext ?? "step";
  const kind = frame.fileKind ?? (frame.eventKind === "action" ? "Rhino command" : "Design file");

  if (!frame.previewUrl && frame.eventKind === "action") {
    return (
      <div key={frame.stateId} className="esi-tm-machine__project-file esi-tm-machine__project-file--action">
        <p className="esi-tm-machine__file-kind">OOO History</p>
        <p className="esi-tm-machine__file-name">{frame.label}</p>
        {frame.actorLabel ? <p className="esi-tm-machine__file-ver">{frame.actorLabel}</p> : null}
        <p className="esi-tm-machine__file-ver">{versionLabel}</p>
      </div>
    );
  }

  return (
    <div key={frame.stateId} className="esi-tm-machine__project-file">
      <p className="esi-tm-machine__file-ext">.{ext}</p>
      <p className="esi-tm-machine__file-kind">{kind}</p>
      <p className="esi-tm-machine__file-name">{frame.filename ?? frame.label}</p>
      <p className="esi-tm-machine__file-ver">{versionLabel}</p>
    </div>
  );
}

/** Public vault time machine — same viewport + scrubber as studio, for explore feed. */
export function PublicVaultMachineEmbed({ projectId, projectTitle }: Props) {
  const [frames, setFrames] = useState<PublicChronicleFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const filmstripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/public/projects/${encodeURIComponent(projectId)}/chronicle`);
        if (!res.ok) return;
        const json = (await res.json()) as { frames?: PublicChronicleFrame[] };
        if (!cancelled && json.frames?.length) {
          setFrames(json.frames);
          setIndex(json.frames.length - 1);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    const strip = filmstripRef.current;
    const active = strip?.querySelector(".esi-tm-machine__frame.is-active");
    if (active instanceof HTMLElement) {
      active.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [index]);

  const title = projectTitle ?? "Vault";
  const frame = frames[index];
  const count = frames.length;

  if (loading) {
    return (
      <div className="esi-tm-machine esi-tm-machine--feed esi-tm-machine--loading" aria-busy="true">
        <p className="esi-tm-machine__loading">Loading vault timeline…</p>
      </div>
    );
  }

  if (!frame || count === 0) {
    return (
      <div className="esi-tm-machine esi-tm-machine--feed esi-tm-machine--empty">
        <p className="esi-tm-machine__empty-title">{title}</p>
        <p className="esi-tm-machine__empty-copy">Open vault to explore the full chronicle.</p>
        <Link href={`/projects/${projectId}`} className="esi-workspace__cta esi-workspace__cta--primary">
          Open vault
        </Link>
      </div>
    );
  }

  const versionLabel = `v${String(index + 1).padStart(2, "0")}`;
  const totalLabel = `v${String(count).padStart(2, "0")}`;
  const dialRotation = count > 1 ? (index / (count - 1)) * 300 - 150 : -150;

  return (
    <div className="esi-tm-machine esi-tm-machine--feed" aria-label={`Vault timeline for ${title}`}>
      <div className="esi-tm-machine__bezel">
        <div className="esi-tm-machine__bezel-left">
          <span className="esi-tm-machine__bezel-label">Vault</span>
          <span className="esi-tm-machine__bezel-vault">{title}</span>
        </div>
        <span className="esi-tm-engine-menu__off">ENG OFF</span>
        <div className="esi-tm-machine__bezel-right">
          <span className="esi-tm-machine__bezel-ver">{versionLabel}</span>
          <span className="esi-tm-machine__bezel-sep">/</span>
          <span className="esi-tm-machine__bezel-total">{totalLabel}</span>
          {frame.isLatest ? <span className="esi-tm-machine__bezel-now">NOW</span> : null}
        </div>
      </div>

      <p className="esi-tm-machine__feed-lede">
        Scrub the spindle — the vault appears in the viewport exactly as it was saved.
      </p>

      <div className="esi-tm-machine__body">
        <div className="esi-tm-machine__ring" aria-hidden>
          <svg viewBox="0 0 200 200" className="esi-tm-machine__ring-svg">
            <circle cx="100" cy="100" r="96" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            <circle
              cx="100"
              cy="100"
              r="88"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="1"
              strokeDasharray="2 6"
              className="esi-tm-machine__ring-spin"
            />
            <g style={{ transform: `rotate(${dialRotation}deg)`, transformOrigin: "100px 100px" }}>
              <line x1="100" y1="100" x2="100" y2="18" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="100" cy="18" r="3" fill="#ffffff" />
            </g>
          </svg>
        </div>

        <div className="esi-tm-machine__viewport">
          <span className="esi-tm-machine__corner esi-tm-machine__corner--tl" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--tr" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--bl" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--br" aria-hidden />

          <div className="esi-tm-machine__screen">
            <ViewportContent frame={frame} versionLabel={versionLabel} />
          </div>

          <div className="esi-tm-machine__screen-meta">
            <p className="esi-tm-machine__moment-title">{frame.label}</p>
            <p className="esi-tm-machine__moment-time">{formatRelativeTime(frame.createdAt)}</p>
          </div>
        </div>
      </div>

      <div ref={filmstripRef} className="esi-tm-machine__filmstrip" role="list" aria-label="Vault versions">
        {frames.map((f, i) => {
          const ver = `v${String(i + 1).padStart(2, "0")}`;
          const isActive = i === index;
          return (
            <button
              key={f.stateId}
              type="button"
              role="listitem"
              className={`esi-tm-machine__frame${isActive ? " is-active" : ""}${f.isLatest ? " is-current" : ""}`}
              onClick={() => setIndex(i)}
              title={f.label}
            >
              <span className="esi-tm-machine__frame-ver">{ver}</span>
              {f.previewUrl && f.previewKind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.previewUrl} alt="" className="esi-tm-machine__frame-img" />
              ) : (
                <span className="esi-tm-machine__frame-fallback">
                  {f.eventKind === "action" ? "CMD" : (f.ext ?? "file").toUpperCase()}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="esi-tm-machine__controls">
        <PublicChronicleScrubber frames={frames} index={index} onIndexChange={setIndex} />
      </div>

      <div className="esi-tm-machine__readout esi-tm-machine__readout--feed">
        <p className="esi-tm-machine__readout-copy">
          {frame.isLatest
            ? "This is the live moment on the vault timeline."
            : "Scrub to see how the project looked at this moment."}
        </p>
        <div className="esi-tm-machine__readout-actions">
          <Link href={`/projects/${projectId}`} className="esi-workspace__cta esi-workspace__cta--primary">
            Open vault
          </Link>
          <Link href={`/projects/${projectId}#chronicle`} className="esi-workspace__cta">
            Full Chronicle
          </Link>
        </div>
      </div>
    </div>
  );
}
