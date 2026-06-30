"use client";

import { useEffect, useMemo, useState } from "react";

export type ChronicleTimelapseFrame = {
  stateId: string;
  label: string;
  previewUrl: string | null;
  previewKind: "image" | "video" | "none";
  createdAt: string;
  index: number;
};

type ChronicleTimelapseProps = {
  projectId: string;
  projectTitle?: string;
  stateCount?: number;
  phase?: string;
  autoPlay?: boolean;
};

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Time-travel preview — scrubs through vault chronicle versions like a captured reel. */
export function ChronicleTimelapse({
  projectId,
  projectTitle,
  stateCount,
  phase,
  autoPlay = true,
}: ChronicleTimelapseProps) {
  const [frames, setFrames] = useState<ChronicleTimelapseFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/public/projects/${encodeURIComponent(projectId)}/chronicle`);
        if (!res.ok) return;
        const json = (await res.json()) as { frames?: ChronicleTimelapseFrame[] };
        if (!cancelled && json.frames?.length) {
          setFrames(json.frames);
          setIndex(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const visualFrames = useMemo(
    () => frames.filter((f) => f.previewUrl && f.previewKind !== "none"),
    [frames],
  );

  useEffect(() => {
    if (!playing || visualFrames.length < 2) return;
    const ms = visualFrames.length >= 8 ? 650 : 900;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % visualFrames.length);
    }, ms);
    return () => window.clearInterval(timer);
  }, [playing, visualFrames.length]);

  const current = visualFrames[index] ?? frames[frames.length - 1] ?? null;

  if (loading) {
    return (
      <div className="esi-chronicle-reel esi-chronicle-reel--loading">
        <span className="esi-chronicle-reel__phase">{phase ?? "CHRONICLE"}</span>
        <p className="esi-chronicle-reel__title">{projectTitle ?? "Vault"}</p>
        <p className="esi-chronicle-reel__meta">Loading timeline…</p>
      </div>
    );
  }

  if (!current?.previewUrl) {
    return (
      <div className="esi-chronicle-reel esi-chronicle-reel--empty">
        <span className="esi-chronicle-reel__phase">{phase ?? "CHRONICLE"}</span>
        <p className="esi-chronicle-reel__title">{projectTitle ?? "Vault"}</p>
        <p className="esi-chronicle-reel__meta">
          {stateCount ?? frames.length} version{(stateCount ?? frames.length) === 1 ? "" : "s"} captured
        </p>
        <p className="esi-chronicle-reel__hint">Open vault to time-travel the full chronicle</p>
      </div>
    );
  }

  return (
    <div
      className="esi-chronicle-reel"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="esi-chronicle-reel__viewport">
        {current.previewKind === "video" ? (
          <video
            key={current.stateId}
            src={current.previewUrl}
            className="esi-chronicle-reel__visual"
            autoPlay
            muted
            loop
            playsInline
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={current.stateId}
            src={current.previewUrl}
            alt={current.label}
            className="esi-chronicle-reel__visual esi-chronicle-reel__visual--fade"
          />
        )}
        <div className="esi-chronicle-reel__scan" aria-hidden />
      </div>

      <div className="esi-chronicle-reel__hud">
        <span className="esi-chronicle-reel__phase">{phase ?? "CHRONICLE"}</span>
        <p className="esi-chronicle-reel__title">{projectTitle ?? current.label}</p>
        <p className="esi-chronicle-reel__meta">
          v{current.index}/{frames.length} · {formatWhen(current.createdAt)}
        </p>
        <div className="esi-chronicle-reel__controls">
          <button
            type="button"
            className="esi-chronicle-reel__play"
            onClick={(e) => {
              e.stopPropagation();
              setPlaying((p) => !p);
            }}
          >
            {playing ? "Pause" : "Play"} reel
          </button>
          {visualFrames.length > 1 ? (
            <input
              type="range"
              min={0}
              max={visualFrames.length - 1}
              value={index}
              className="esi-chronicle-reel__scrub"
              aria-label="Scrub chronicle"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                setPlaying(false);
                setIndex(Number(e.target.value));
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
