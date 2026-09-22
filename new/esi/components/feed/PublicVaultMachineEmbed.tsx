"use client";

import { useEffect, useMemo, useState } from "react";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { indexChronicleFrameByState } from "@/lib/chronicle/chronicle-share-landing";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  prefetchPublicChronicle,
  publicChronicleWarmScope,
  scheduleChronicleIdle,
} from "@/lib/media/prefetch-project-chronicle";
import {
  getWarmManifest,
  momentSpanLeadingToTip,
  setWarmManifest,
  warmAround,
} from "@/lib/media/warm-cache";
import { trackShareEvent } from "@/lib/social/share-analytics";

type Props = {
  projectId: string;
  projectTitle?: string;
  /** Shared Chronicle permalink `?state=` (or #state- id). */
  focusStateId?: string | null;
};

type CachedChronicle = {
  frames: PublicChronicleFrame[];
  branches: string[];
};

type HistoryMode = "moments" | "seals";

/** Public vault time machine: Moments (all) vs Seals (tips → span), with WarmCache. */
export function PublicVaultMachineEmbed({
  projectId,
  projectTitle,
  focusStateId = null,
}: Props) {
  const [allFrames, setAllFrames] = useState<PublicChronicleFrame[]>([]);
  const [branches, setBranches] = useState<string[]>(["main"]);
  const [activeBranch, setActiveBranch] = useState("main");
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [historyMode, setHistoryMode] = useState<HistoryMode>("moments");
  /** Tip index into allFrames when drilled into a Seal span. */
  const [sealTipIndex, setSealTipIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visitedModes, setVisitedModes] = useState<Record<HistoryMode, boolean>>({
    moments: true,
    seals: false,
  });

  const scope = publicChronicleWarmScope(projectId, activeBranch);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setError(null);
      const cached = getWarmManifest<CachedChronicle>(scope);
      if (cached?.frames?.length) {
        setAllFrames(cached.frames);
        if (cached.branches?.length) setBranches(cached.branches);
        setIndex(indexChronicleFrameByState(cached.frames, focusStateId));
        setLoading(false);
        warmAround(
          cached.frames.map((f) => ({ id: f.oooEventId ?? f.stateId, previewUrl: f.previewUrl })),
          cached.frames.length - 1,
        );
      } else {
        // Only cold-load when nothing is painted.
        setLoading(true);
      }
      try {
        const payload = await prefetchPublicChronicle(projectId, {
          branch: activeBranch,
          force: true,
        });
        if (cancelled) return;
        if (!payload) throw new Error("Could not load this vault's moments.");
        const frames = payload.frames;
        const nextBranches = payload.branches.length ? payload.branches : ["main"];
        setBranches(nextBranches);
        setAllFrames(frames);
        setWarmManifest(scope, { frames, branches: nextBranches });
        setIndex(indexChronicleFrameByState(frames, focusStateId));
        setSealTipIndex(null);
        warmAround(
          frames.map((f) => ({ id: f.oooEventId ?? f.stateId, previewUrl: f.previewUrl })),
          frames.length > 0 ? frames.length - 1 : 0,
        );
      } catch (e) {
        if (!cancelled) {
          if (!cached?.frames?.length) setAllFrames([]);
          setError(e instanceof Error ? e.message : "Could not load moments.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, activeBranch, focusStateId, scope]);

  useEffect(() => {
    trackShareEvent("share.landed", {
      kind: focusStateId ? "chronicle" : "vault",
      id: focusStateId || projectId,
      view: focusStateId ? "chronicle" : "vault",
      has_state: Boolean(focusStateId),
    });
  }, [projectId, focusStateId]);

  // Idle-warm Seals mode so mode switch never cold-starts.
  useEffect(() => {
    if (allFrames.length === 0) return;
    return scheduleChronicleIdle(() => {
      setVisitedModes((prev) => ({ ...prev, seals: true }));
    });
  }, [allFrames.length]);

  const sealTipIndices = useMemo(() => {
    const out: number[] = [];
    allFrames.forEach((f, i) => {
      if (f.isSealTip) out.push(i);
    });
    return out;
  }, [allFrames]);

  const momentsFrames = allFrames;
  const sealsListFrames = useMemo(
    () => sealTipIndices.map((i) => allFrames[i]!).filter(Boolean),
    [allFrames, sealTipIndices],
  );
  const sealSpanFrames = useMemo(() => {
    if (sealTipIndex == null) return [];
    return momentSpanLeadingToTip(allFrames, sealTipIndex);
  }, [allFrames, sealTipIndex]);

  const displayFrames = useMemo(() => {
    if (historyMode === "moments") return momentsFrames;
    if (sealTipIndex != null) return sealSpanFrames;
    return sealsListFrames;
  }, [historyMode, momentsFrames, sealSpanFrames, sealTipIndex, sealsListFrames]);

  function onHistoryModeChange(mode: HistoryMode) {
    setVisitedModes((prev) => ({ ...prev, [mode]: true }));
    setHistoryMode(mode);
    setSealTipIndex(null);
    if (mode === "moments") {
      setIndex(Math.max(0, allFrames.length - 1));
    } else {
      setIndex(0);
    }
  }

  function onModeIntent(mode: HistoryMode) {
    setVisitedModes((prev) => ({ ...prev, [mode]: true }));
    void prefetchPublicChronicle(projectId, { branch: activeBranch, cacheOnlyMiss: true });
  }

  function onIndexChange(next: number) {
    if (historyMode === "seals" && sealTipIndex == null && sealTipIndices.length > 0) {
      const tipIdx = sealTipIndices[next];
      if (tipIdx != null) {
        setSealTipIndex(tipIdx);
        const span = momentSpanLeadingToTip(allFrames, tipIdx);
        setIndex(Math.max(0, span.length - 1));
        return;
      }
    }
    setIndex(next);
  }

  const sealsEmptyCopy =
    "No Seals yet. Every capture is still a Moment. Switch to Moments to scrub the full History.";

  // Never full-page loading flash on mode switch when frames are cached.
  const machineLoading = loading && allFrames.length === 0;

  return (
    <section aria-label="Vault moments">
      {error ? <p role="alert">{error}</p> : null}
      {historyMode === "seals" && sealTipIndex != null ? (
        <p style={{ marginBottom: "0.75rem" }}>
          <button
            type="button"
            className="esi-public-vault__btn"
            onClick={() => {
              setSealTipIndex(null);
              setIndex(0);
            }}
          >
            ← Seals
          </button>
          {" "}
          Moments that led to this Seal tip.
        </p>
      ) : null}

      <div className="esi-public-vault__keepalive" data-history-mode={historyMode}>
        {visitedModes.moments || historyMode === "moments" ? (
          <div
            className={`esi-public-vault__panel${historyMode === "moments" ? " is-active" : " is-hidden"}`}
            aria-hidden={historyMode !== "moments"}
            inert={historyMode !== "moments" || undefined}
            data-mode="moments"
          >
            <ChronicleMachineDisplay
              projectId={projectId}
              projectTitle={projectTitle ?? "Vault"}
              frames={historyMode === "moments" ? displayFrames : momentsFrames}
              index={historyMode === "moments" ? index : Math.max(0, momentsFrames.length - 1)}
              onIndexChange={onIndexChange}
              variant="feed"
              loading={machineLoading}
              branches={branches}
              activeBranch={activeBranch}
              onBranchChange={(b) => {
                setActiveBranch(b);
                setSealTipIndex(null);
              }}
              emptyCopy="No captured moments yet."
              hideEmptyOpenVault
              stageMode
              historyMode="moments"
              onHistoryModeChange={(mode) => {
                onModeIntent(mode);
                onHistoryModeChange(mode);
              }}
              sealTipCount={sealTipIndices.length}
              sealsEmptyCopy={sealsEmptyCopy}
            />
          </div>
        ) : null}

        {visitedModes.seals || historyMode === "seals" ? (
          <div
            className={`esi-public-vault__panel${historyMode === "seals" ? " is-active" : " is-hidden"}`}
            aria-hidden={historyMode !== "seals"}
            inert={historyMode !== "seals" || undefined}
            data-mode="seals"
          >
            <ChronicleMachineDisplay
              projectId={projectId}
              projectTitle={projectTitle ?? "Vault"}
              frames={historyMode === "seals" ? displayFrames : sealsListFrames}
              index={historyMode === "seals" ? index : 0}
              onIndexChange={onIndexChange}
              variant="feed"
              loading={machineLoading && sealsListFrames.length === 0}
              branches={branches}
              activeBranch={activeBranch}
              onBranchChange={(b) => {
                setActiveBranch(b);
                setSealTipIndex(null);
              }}
              emptyCopy={sealsEmptyCopy}
              hideEmptyOpenVault
              stageMode
              historyMode="seals"
              onHistoryModeChange={(mode) => {
                onModeIntent(mode);
                onHistoryModeChange(mode);
              }}
              sealTipCount={sealTipIndices.length}
              sealsEmptyCopy={sealsEmptyCopy}
            />
          </div>
        ) : null}
      </div>

      {!machineLoading && displayFrames.length > 0 && historyMode === "moments" ? (
        <div
          aria-label="All moments, including Seals"
          tabIndex={0}
          style={{
            maxHeight: "80svh",
            overflowY: "auto",
            scrollSnapType: "y proximity",
            marginTop: 24,
            borderRadius: 20,
          }}
        >
          {displayFrames.map((frame, i) => (
            <article
              key={frame.oooEventId || frame.stateId}
              style={{ scrollSnapAlign: "start", padding: "12px 0 28px" }}
            >
              {frame.previewUrl ? (
                frame.previewKind === "video" ? (
                  <video
                    src={frame.previewUrl}
                    controls
                    playsInline
                    preload="metadata"
                    style={{
                      width: "100%",
                      maxHeight: "64svh",
                      objectFit: "contain",
                      borderRadius: 16,
                    }}
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={frame.previewUrl}
                    alt={frame.label}
                    loading="lazy"
                    style={{
                      width: "100%",
                      maxHeight: "64svh",
                      objectFit: "contain",
                      borderRadius: 16,
                    }}
                  />
                )
              ) : (
                <p style={{ padding: "48px 16px" }}>No capture available for this moment.</p>
              )}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                }}
              >
                <div>
                  <strong>
                    {frame.isSealTip ? "◆ " : ""}
                    {frame.label}
                  </strong>
                  <p>
                    {frame.isSealTip ? "Seal" : "Moment"} ·{" "}
                    <time dateTime={frame.createdAt}>
                      {new Date(frame.createdAt).toLocaleString()}
                    </time>
                  </p>
                </div>
                <button
                  type="button"
                  className="esi-public-vault__btn"
                  onClick={() => setIndex(i)}
                  aria-pressed={index === i}
                >
                  Select moment
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
