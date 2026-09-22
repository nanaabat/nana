"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from "react";
import { TimeMachineAskButton } from "@/components/ooo/TimeMachineAskButton";
import { ChronicleModelOrbit } from "@/components/chronicle/ChronicleModelOrbit";
import { ChronicleVaultReelExport } from "@/components/chronicle/ChronicleVaultReelExport";
import { TimeMachinePostModal } from "@/components/chronicle/TimeMachinePostModal";
import { PublicChronicleScrubber } from "@/components/feed/PublicChronicleScrubber";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { ZipVaultModal } from "@/components/projects/ZipVaultModal";
import { TimeMachineEngineDial } from "@/components/studio/TimeMachineEngineDial";
import { chronicleFrameThumbSrc } from "@/lib/chronicle/chronicle-frame-previews";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  downloadChronicleExactCad,
  openChronicleInCad,
} from "@/lib/ooo/chronicle-exact-download";
import { VAULT_SHEET_COPY } from "@/lib/ooo/vault-sheet";
import { formatRelativeTime } from "@/lib/utils/format";
import { lookingDiffIndices } from "@/lib/projects/looking-diff";
import { LOOKING_DIFF_COPY } from "@/lib/projects/studio-field-practices";
import { buildShipLineAboutHref } from "@/lib/ii1/line-work-ref";
import { warmAround } from "@/lib/media/warm-cache";
import {
  CHRONICLE_MOMENT_DRAG_TYPE,
  chronicleMomentDragPayload,
} from "@/lib/projects/line";
import { VaultIconButton } from "@/components/vault/VaultIconButton";
import {
  VaultChronicleIcon,
  VaultDownloadIcon,
  VaultLineIcon,
  VaultLookingDiffIcon,
  VaultOpenCadIcon,
  VaultOpenMomentIcon,
  VaultPostIcon,
  VaultRefreshIcon,
} from "@/components/vault/VaultActionIcons";
import { Ii1ForkActionIcon, Ii1ZipActionIcon } from "@/components/feed/Ii1ActionIcons";

function frameSheetName(frame: PublicChronicleFrame): string {
  return (frame.filename || frame.downloadFilename || "").trim();
}

type ChronicleMachineDisplayProps = {
  projectId: string;
  projectTitle: string;
  frames: PublicChronicleFrame[];
  index: number;
  onIndexChange: (index: number) => void;
  variant?: "feed" | "studio";
  demoMode?: boolean;
  loading?: boolean;
  emptyTitle?: string;
  emptyCopy?: string;
  branches?: string[];
  activeBranch?: string;
  onBranchChange?: (branch: string) => void;
  creatorHandle?: string | null;
  /** When set, Zip proposes rejoin to this parent vault. */
  forkParentId?: string | null;
  /** Manual refresh (new Seal sync). Shown next to Download. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Banner when a new moment (or Seal tip) arrived automatically. */
  newSealNotice?: string | null;
  /** History mode chrome: Moments = all; Seals = tip list then span. */
  historyMode?: "moments" | "seals";
  onHistoryModeChange?: (mode: "moments" | "seals") => void;
  /** Seal tip count for Moments-only vaults (hide Seals chrome when 0). */
  sealTipCount?: number;
  /** When in Seals list (not yet drilled), optional empty hint. */
  sealsEmptyCopy?: string | null;
  /** Hide empty-state Open vault CTA (vault details already is the vault). */
  hideEmptyOpenVault?: boolean;
  /** Compact icon toolbar instead of text CTAs (vault Chronicle tab). */
  iconActions?: boolean;
  /** Open Seal → Moments drill (vault Chronicle Seals / Seal CAD). */
  onOpenSealMoments?: (frame: PublicChronicleFrame) => void;
  openSealMomentsLabel?: string;
};

function FrameThumb({ frame }: { frame: PublicChronicleFrame }) {
  const src = chronicleFrameThumbSrc(frame);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src, frame.stateId]);

  if (src && frame.previewKind !== "video" && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className="esi-tm-machine__frame-img"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className="esi-tm-machine__frame-fallback">
      {frame.label?.slice(0, 10) || (frame.eventKind === "action" ? "CMD" : (frame.ext ?? "file").toUpperCase())}
    </span>
  );
}

function ViewportContent({
  frame,
  versionLabel,
  compact = false,
}: {
  frame: PublicChronicleFrame;
  versionLabel: string;
  compact?: boolean;
}) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const previewSrc = frame.previewUrl && !previewFailed ? frame.previewUrl : null;

  useEffect(() => {
    setPreviewFailed(false);
  }, [frame.previewUrl, frame.stateId]);

  if (previewSrc && frame.previewKind === "video") {
    return (
      <video
        key={frame.stateId}
        src={previewSrc}
        className="esi-tm-machine__project-img"
        muted
        playsInline
        autoPlay
        loop
      />
    );
  }

  if (frame.modelRefs?.length || frame.modelUrl) {
    return (
      <ChronicleModelOrbit
        key={`${frame.stateId}-mesh`}
        modelUrl={frame.modelUrl}
        modelRefs={frame.modelRefs}
        stillSrc={previewSrc}
        alt={frame.label}
      />
    );
  }

  if (previewSrc && frame.previewKind !== "video") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={frame.stateId}
        src={previewSrc}
        alt={frame.label}
        className="esi-tm-machine__project-img"
        draggable={false}
        onError={() => setPreviewFailed(true)}
      />
    );
  }

  const ext = frame.ext ?? "3dm";
  const kind = frame.fileKind ?? (frame.eventKind === "action" ? "Rhino command" : "Design file");

  if (frame.eventKind === "action" || !frame.filename) {
    return (
      <div key={frame.stateId} className="esi-tm-machine__project-file esi-tm-machine__project-file--action">
        <p className="esi-tm-machine__file-kind">{compact ? "HISTORY" : "OOO HISTORY"}</p>
        <p className="esi-tm-machine__file-name">{frame.label}</p>
        {frame.actorLabel ? <p className="esi-tm-machine__file-ver">{frame.actorLabel}</p> : null}
        <p className="esi-tm-machine__file-ver">{versionLabel}</p>
        {compact ? null : (
          <p className="esi-tm-machine__viewport-hint">
            No viewport still yet. Pause after a command (or Seal) in Dood so the still can sync,
            then Refresh.
          </p>
        )}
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

/** Shared OOO History time machine studio cockpit + explore feed use the same spindle. */
export function ChronicleMachineDisplay({
  projectId,
  projectTitle,
  frames,
  index,
  onIndexChange,
  variant = "feed",
  demoMode = false,
  loading = false,
  emptyTitle,
  emptyCopy,
  branches = [],
  activeBranch = "main",
  onBranchChange,
  creatorHandle = null,
  forkParentId = null,
  onRefresh,
  refreshing = false,
  newSealNotice = null,
  historyMode = "moments",
  onHistoryModeChange,
  sealTipCount = 0,
  sealsEmptyCopy = null,
  hideEmptyOpenVault = false,
  iconActions = false,
  onOpenSealMoments,
  openSealMomentsLabel = "Open moments for this Seal",
}: ChronicleMachineDisplayProps) {
  const filmstripRef = useRef<HTMLDivElement>(null);
  const dialGlowId = useId();
  const [forkOpen, setForkOpen] = useState(false);
  const [zipOpen, setZipOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const [sheetFilter, setSheetFilter] = useState("");
  const [lookingDiff, setLookingDiff] = useState(false);
  const [compareIndex, setCompareIndex] = useState(0);
  const isFeed = variant === "feed";
  const machineClass = `esi-tm-machine esi-tm-machine--chrono${isFeed ? " esi-tm-machine--feed" : ""}${loading ? " esi-tm-machine--loading" : ""}`;
  const [travelFlash, setTravelFlash] = useState(0);

  const sheetOptions = useMemo(() => {
    const names = new Set<string>();
    for (const f of frames) {
      const n = frameSheetName(f);
      if (n) names.add(n);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [frames]);

  const visibleFrames = useMemo(() => {
    if (!sheetFilter) return frames;
    return frames.filter((f) => frameSheetName(f) === sheetFilter);
  }, [frames, sheetFilter]);

  const safeIndex = Math.min(index, Math.max(0, visibleFrames.length - 1));
  const frame = visibleFrames[safeIndex];
  const count = visibleFrames.length;
  const title = projectTitle || VAULT_SHEET_COPY.untitledVault;
  const diffPair = lookingDiffIndices(count, compareIndex, safeIndex);
  const leftFrame = visibleFrames[diffPair.left] || frame;
  const rightFrame = visibleFrames[diffPair.right] || frame;

  useEffect(() => {
    if (index !== safeIndex) onIndexChange(safeIndex);
  }, [index, safeIndex, onIndexChange]);

  useEffect(() => {
    const strip = filmstripRef.current;
    const active = strip?.querySelector(".esi-tm-machine__frame.is-active");
    if (active instanceof HTMLElement) {
      active.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
    setTravelFlash((n) => n + 1);
  }, [safeIndex]);

  useEffect(() => {
    setDownloadError(null);
    setDownloadNote(null);
  }, [safeIndex, frame?.stateId]);

  useEffect(() => {
    warmAround(
      visibleFrames.map((f) => ({
        id: f.oooEventId ?? f.stateId,
        previewUrl: f.previewUrl,
      })),
      safeIndex,
      { radius: 4 },
    );
  }, [visibleFrames, safeIndex]);

  if (loading) {
    return (
      <div className={machineClass} aria-busy="true">
        <p className="esi-tm-machine__loading">Loading OOO History…</p>
      </div>
    );
  }

  if (!frame || count === 0) {
    return (
      <div className={`${machineClass} esi-tm-machine--empty`}>
        {onHistoryModeChange ? (
          <div className="esi-tm-machine__branch-tabs" role="tablist" aria-label="Moments or Seals">
            <button
              type="button"
              role="tab"
              aria-selected={historyMode === "moments"}
              className={`esi-tm-machine__branch-tab${historyMode === "moments" ? " is-active" : ""}`}
              onClick={() => onHistoryModeChange("moments")}
            >
              Moments
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={historyMode === "seals"}
              className={`esi-tm-machine__branch-tab${historyMode === "seals" ? " is-active" : ""}`}
              onClick={() => onHistoryModeChange("seals")}
            >
              Seals{sealTipCount > 0 ? ` · ${sealTipCount}` : ""}
            </button>
          </div>
        ) : null}
        <p className="esi-tm-machine__empty-title">{emptyTitle ?? title}</p>
        <p className="esi-tm-machine__empty-copy">
          {historyMode === "seals" && sealsEmptyCopy
            ? sealsEmptyCopy
            : emptyCopy
              ?? "Waiting for first History sync. In Rhino, Connect (dc) binds a sheet to this vault."}
        </p>
        {!demoMode && !hideEmptyOpenVault ? (
          <Link href={`/projects/${projectId}?tab=chronicle`} className="esi-workspace__cta esi-workspace__cta--primary">
            Open vault
          </Link>
        ) : null}
      </div>
    );
  }

  const versionLabel = `v${String(safeIndex + 1).padStart(2, "0")}`;
  const totalLabel = `v${String(count).padStart(2, "0")}`;
  const dialRotation = count > 1 ? (safeIndex / (count - 1)) * 300 - 150 : -150;
  const showBranches = branches.length > 1 && onBranchChange;
  const openCadShort =
    (frame.openInCadLabel || "Open").replace(/^Open in\s+/i, "").trim() || "Open";

  async function onDownloadExact() {
    if (demoMode || downloadBusy) return;
    setDownloadError(null);
    setDownloadNote(null);
    setDownloadBusy(true);
    try {
      await downloadChronicleExactCad(frame, projectId);
      setDownloadNote(
        `Saved ${frame.downloadFilename || frame.filename || "CAD file"} with the original extension.`,
      );
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setDownloadBusy(false);
    }
  }

  async function onOpenInCad() {
    if (demoMode || downloadBusy) return;
    setDownloadError(null);
    setDownloadNote(null);
    setDownloadBusy(true);
    try {
      const note = await openChronicleInCad(frame);
      setDownloadNote(note);
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : "Could not open in CAD");
    } finally {
      setDownloadBusy(false);
    }
  }

  return (
    <div className={machineClass} aria-label={`Time Machine for ${title}`} data-travel={travelFlash}>
      <div className="esi-tm-machine__atmosphere" aria-hidden />
      <div className="esi-tm-machine__bezel">
        <div className="esi-tm-machine__bezel-left">
          <span className="esi-tm-machine__bezel-pulse" aria-hidden />
          <span className="esi-tm-machine__bezel-label">Vault</span>
          <span className="esi-tm-machine__bezel-vault">{title}</span>
        </div>
        {isFeed ? (
          <span className="esi-tm-engine-menu__off">ENG OFF</span>
        ) : (
          <TimeMachineEngineDial projectId={projectId} variant="bezel" />
        )}
        <div className="esi-tm-machine__bezel-right">
          <span className="esi-tm-machine__bezel-stamp">CHRONO</span>
          <span className="esi-tm-machine__bezel-ver">{versionLabel}</span>
          <span className="esi-tm-machine__bezel-sep">/</span>
          <span className="esi-tm-machine__bezel-total">{totalLabel}</span>
          {frame.isLatest ? <span className="esi-tm-machine__bezel-now">NOW</span> : null}
        </div>
      </div>

      {onHistoryModeChange ? (
        <div className="esi-tm-machine__branch-tabs" role="tablist" aria-label="Moments or Seals">
          <button
            type="button"
            role="tab"
            aria-selected={historyMode === "moments"}
            className={`esi-tm-machine__branch-tab${historyMode === "moments" ? " is-active" : ""}`}
            onClick={() => onHistoryModeChange("moments")}
          >
            Moments
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={historyMode === "seals"}
            className={`esi-tm-machine__branch-tab${historyMode === "seals" ? " is-active" : ""}`}
            onClick={() => onHistoryModeChange("seals")}
            title={
              sealTipCount === 0
                ? "No Seals yet. Every capture is still a Moment."
                : "Named tips. Open a Seal to see the moments that led to it."
            }
          >
            Seals{sealTipCount > 0 ? ` · ${sealTipCount}` : ""}
          </button>
        </div>
      ) : null}

      {showBranches ? (
        <div className="esi-tm-machine__branch-tabs" role="tablist" aria-label="History branches">
          {branches.map((branch) => (
            <button
              key={branch}
              type="button"
              role="tab"
              aria-selected={branch === activeBranch}
              className={`esi-tm-machine__branch-tab${branch === activeBranch ? " is-active" : ""}`}
              onClick={() => onBranchChange(branch)}
            >
              {branch}
            </button>
          ))}
        </div>
      ) : null}

      {sheetOptions.length >= 1 ? (
        <div className="esi-tm-machine__branch-tabs" role="tablist" aria-label="Sheets in this vault">
          <p className="esi-tm-machine__bezel-label" style={{ margin: "0 0.5rem 0 0", alignSelf: "center" }}>
            Sheet: {sheetFilter || sheetOptions[0] || VAULT_SHEET_COPY.untitledSheet}
          </p>
          {sheetOptions.length > 1 ? (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={!sheetFilter}
                className={`esi-tm-machine__branch-tab${!sheetFilter ? " is-active" : ""}`}
                onClick={() => {
                  setSheetFilter("");
                  onIndexChange(0);
                }}
              >
                {VAULT_SHEET_COPY.sheetFilterAll}
              </button>
              {sheetOptions.map((sheet) => (
                <button
                  key={sheet}
                  type="button"
                  role="tab"
                  aria-selected={sheetFilter === sheet}
                  className={`esi-tm-machine__branch-tab${sheetFilter === sheet ? " is-active" : ""}`}
                  onClick={() => {
                    setSheetFilter(sheet);
                    onIndexChange(0);
                  }}
                >
                  {sheet}
                </button>
              ))}
            </>
          ) : (
            <span className={`esi-tm-machine__branch-tab is-active`} aria-current="true">
              {sheetOptions[0]}
            </span>
          )}
        </div>
      ) : null}

      <div className="esi-tm-machine__body">
        <div className="esi-tm-machine__ring" aria-hidden>
          <svg viewBox="0 0 200 200" className="esi-tm-machine__ring-svg">
            <defs>
              <radialGradient id={dialGlowId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), 0.08)" />
                <stop offset="70%" stopColor="rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), 0)" />
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="98" fill={`url(#${dialGlowId})`} />
            <circle
              cx="100"
              cy="100"
              r="94"
              fill="none"
              stroke="rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), 0.14)"
              strokeWidth="1"
            />
            <circle
              cx="100"
              cy="100"
              r="86"
              fill="none"
              stroke="rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), 0.28)"
              strokeWidth="1.2"
              strokeDasharray="2 5"
              className="esi-tm-machine__ring-spin"
            />
            <circle
              cx="100"
              cy="100"
              r="78"
              fill="none"
              stroke="rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), 0.18)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${count > 1 ? (safeIndex / (count - 1)) * 490 : 0} 490`}
              transform="rotate(-90 100 100)"
              className="esi-tm-machine__ring-progress"
            />
            {Array.from({ length: 72 }, (_, i) => {
              const a = (i / 72) * Math.PI * 2 - Math.PI / 2;
              const major = i % 6 === 0;
              const r1 = major ? 88 : 91;
              const r2 = 94;
              return (
                <line
                  key={i}
                  x1={100 + Math.cos(a) * r1}
                  y1={100 + Math.sin(a) * r1}
                  x2={100 + Math.cos(a) * r2}
                  y2={100 + Math.sin(a) * r2}
                  stroke={`rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), ${major ? 0.55 : 0.22})`}
                  strokeWidth={major ? 1.4 : 0.8}
                />
              );
            })}
            <g
              className="esi-tm-machine__needle"
              style={{ transform: `rotate(${dialRotation}deg)`, transformOrigin: "100px 100px" }}
            >
              <line
                x1="100"
                y1="108"
                x2="100"
                y2="22"
                stroke="rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), 0.92)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="100" cy="22" r="3.5" fill="var(--esi-tm-hub-fill)" className="esi-tm-machine__hub" />
              <circle
                cx="100"
                cy="100"
                r="5"
                fill="var(--esi-tm-hub-fill)"
                stroke="rgba(var(--esi-tm-ink-r), var(--esi-tm-ink-g), var(--esi-tm-ink-b), 0.35)"
                strokeWidth="1"
              />
            </g>
          </svg>
        </div>

        <div className="esi-tm-machine__viewport">
          <span className="esi-tm-machine__corner esi-tm-machine__corner--tl" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--tr" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--bl" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--br" aria-hidden />
          <div className="esi-tm-machine__hud" aria-hidden>
            <span className="esi-tm-machine__hud-ver">{versionLabel}</span>
            <span className="esi-tm-machine__hud-frac">
              {safeIndex + 1} · {count}
            </span>
          </div>
          <div key={travelFlash} className="esi-tm-machine__travel-flash" aria-hidden />

          {lookingDiff && leftFrame && rightFrame ? (
            <div className="esi-tm-looking-diff" aria-label="Looking Diff">
              <div className="esi-tm-looking-diff__pane">
                <span className="esi-tm-looking-diff__tag">A</span>
                <div className="esi-tm-machine__screen">
                  <ViewportContent
                    frame={leftFrame}
                    versionLabel={`v${String(diffPair.left + 1).padStart(2, "0")}`}
                    compact={iconActions}
                  />
                </div>
                <p className="esi-tm-looking-diff__label">{leftFrame.label}</p>
              </div>
              <div className="esi-tm-looking-diff__pane">
                <span className="esi-tm-looking-diff__tag">B</span>
                <div className="esi-tm-machine__screen">
                  <ViewportContent
                    frame={rightFrame}
                    versionLabel={`v${String(diffPair.right + 1).padStart(2, "0")}`}
                    compact={iconActions}
                  />
                </div>
                <p className="esi-tm-looking-diff__label">{rightFrame.label}</p>
              </div>
            </div>
          ) : (
            <div className="esi-tm-machine__screen">
              <ViewportContent frame={frame} versionLabel={versionLabel} compact={iconActions} />
            </div>
          )}

          <div
            className="esi-tm-machine__screen-meta"
            draggable={!demoMode}
            title={demoMode ? undefined : "Drag this moment onto Vault chain"}
            onDragStart={(e: DragEvent) => {
              if (demoMode) return;
              const payload = chronicleMomentDragPayload({
                projectId,
                stateId: frame.stateId,
                title: frame.label || "Moment",
              });
              e.dataTransfer.effectAllowed = "copy";
              e.dataTransfer.setData(CHRONICLE_MOMENT_DRAG_TYPE, payload);
              e.dataTransfer.setData("text/plain", payload);
            }}
          >
            <p className="esi-tm-machine__moment-title">
              {frame.isSealTip ? `◆ ${frame.label}` : frame.label}
            </p>
            {frame.sealNote && frame.isSealTip ? (
              <p className="esi-tm-machine__moment-time">Seal note · {frame.sealNote}</p>
            ) : null}
            <p className="esi-tm-machine__moment-time">
              {frame.actorLabel ? `${frame.actorLabel} · ` : ""}
              {formatRelativeTime(frame.createdAt)}
            </p>
          </div>
        </div>
      </div>

      <div className="esi-tm-machine__reel">
        <span className="esi-tm-machine__sprocket esi-tm-machine__sprocket--left" aria-hidden />
        <div ref={filmstripRef} className="esi-tm-machine__filmstrip" role="list" aria-label="Time Machine steps">
        {visibleFrames.map((f, i) => {
          const ver = `v${String(i + 1).padStart(2, "0")}`;
          const isActive = i === safeIndex;
          return (
            <button
              key={f.oooEventId ?? f.stateId}
              type="button"
              role="listitem"
              className={`esi-tm-machine__frame${isActive ? " is-active" : ""}${f.isLatest ? " is-current" : ""}${f.isSealTip ? " is-seal" : ""}`}
              onClick={() => onIndexChange(i)}
              onDoubleClick={() => {
                if (!demoMode && onOpenSealMoments && f.isSealTip) onOpenSealMoments(f);
              }}
              title={
                demoMode
                  ? f.label
                  : f.isSealTip && onOpenSealMoments
                    ? `${f.label} · double-click to open moments`
                    : `${f.label} · drag onto Vault chain`
              }
              draggable={!demoMode}
              onDragStart={(e) => {
                if (demoMode) return;
                const payload = chronicleMomentDragPayload({
                  projectId,
                  stateId: f.stateId,
                  title: f.label || "Moment",
                });
                e.dataTransfer.effectAllowed = "copy";
                e.dataTransfer.setData(CHRONICLE_MOMENT_DRAG_TYPE, payload);
                e.dataTransfer.setData("text/plain", payload);
              }}
            >
              <span className="esi-tm-machine__frame-ver">
                {f.isSealTip ? "SEAL" : ver}
              </span>
              <FrameThumb frame={f} />
            </button>
          );
        })}
        </div>
        <span className="esi-tm-machine__sprocket esi-tm-machine__sprocket--right" aria-hidden />
      </div>

      <div className="esi-tm-machine__controls">
        <PublicChronicleScrubber
          frames={visibleFrames}
          index={safeIndex}
          onIndexChange={onIndexChange}
          hideHint
        />
      </div>

      <div className="esi-tm-machine__readout esi-tm-machine__readout--icons">
        {newSealNotice ? (
          <p className="esi-tm-machine__download-note" role="status">
            {newSealNotice}
          </p>
        ) : null}
        <div
          className="esi-tm-machine__readout-actions esi-tm-machine__readout-actions--icons"
          role="toolbar"
          aria-label="Time Machine actions"
        >
          <VaultIconButton
            label={lookingDiff ? "Exit" : "Compare"}
            icon={<VaultLookingDiffIcon />}
            title={LOOKING_DIFF_COPY}
            showLabel
            active={lookingDiff}
            disabled={count < 2}
            onClick={() => {
              if (!lookingDiff) setCompareIndex(Math.max(0, safeIndex - 1));
              setLookingDiff((v) => !v);
            }}
          />
          {lookingDiff ? (
            <VaultIconButton
              label="Pin A"
              icon={<VaultLookingDiffIcon />}
              title="Set left pane (A) to current scrub"
              showLabel
              onClick={() => setCompareIndex(safeIndex)}
            />
          ) : null}
          {!demoMode && onOpenSealMoments && frame.isSealTip ? (
            <VaultIconButton
              label="Moments"
              icon={<VaultOpenMomentIcon />}
              title="Drill into the moments that led to this Seal"
              showLabel
              onClick={() => onOpenSealMoments(frame)}
            />
          ) : null}
          {!demoMode && onRefresh ? (
            <VaultIconButton
              label={refreshing ? "…" : "Refresh"}
              icon={<VaultRefreshIcon />}
              title="Pull latest Seals and moments"
              showLabel
              disabled={refreshing}
              onClick={() => onRefresh()}
            />
          ) : null}
          {!demoMode ? (
            <VaultIconButton
              label={downloadBusy ? "…" : "Download"}
              icon={<VaultDownloadIcon />}
              title={
                frame.canDownload
                  ? frame.isSealTip
                    ? `Save CAD up to this Seal (${frame.downloadFilename ?? "CAD"})`
                    : `Save exact CAD (${frame.downloadFilename ?? "CAD"})`
                  : "Seal or Save in Dood while connected, then Refresh"
              }
              showLabel
              disabled={!frame.canDownload || downloadBusy}
              onClick={() => void onDownloadExact()}
            />
          ) : null}
          {!demoMode ? (
            <VaultIconButton
              label={downloadBusy ? "…" : openCadShort}
              icon={<VaultOpenCadIcon />}
              title={frame.openInCadLabel || "Open in CAD"}
              showLabel
              disabled={downloadBusy}
              onClick={() => void onOpenInCad()}
            />
          ) : null}
          {!isFeed ? (
            <TimeMachineAskButton projectId={projectId} iconOnly showLabel />
          ) : null}
          {!demoMode ? (
            <ChronicleVaultReelExport
              projectTitle={title}
              frames={frames}
              creatorHandle={creatorHandle}
              iconTrigger
            />
          ) : null}
          {!demoMode ? (
            <>
              <VaultIconButton
                label="Post"
                icon={<VaultPostIcon />}
                showLabel
                onClick={() => setPostOpen(true)}
              />
              <VaultIconButton
                label="Line"
                icon={<VaultLineIcon />}
                title="Drop a short public Line about this moment"
                showLabel
                href={buildShipLineAboutHref({
                  projectId,
                  projectTitle: title,
                  momentLabel: frame.label || frame.filename || title,
                  stateId: frame.stateId,
                })}
              />
              <VaultIconButton
                label="Fork"
                icon={<Ii1ForkActionIcon />}
                showLabel
                onClick={() => setForkOpen(true)}
              />
              <VaultIconButton
                label="Zip"
                icon={<Ii1ZipActionIcon />}
                title={
                  forkParentId
                    ? "Propose rejoining this fork to its parent vault"
                    : "Zip is for forked vaults"
                }
                showLabel
                disabled={!forkParentId}
                onClick={() => {
                  if (forkParentId) setZipOpen(true);
                }}
              />
            </>
          ) : null}
          {isFeed && !hideEmptyOpenVault ? (
            <VaultIconButton
              label="Vault"
              icon={<VaultChronicleIcon />}
              showLabel
              href={`/projects/${projectId}?tab=chronicle`}
            />
          ) : null}
        </div>
        {downloadError ? (
          <p className="esi-tm-machine__download-error" role="alert">
            {downloadError}
          </p>
        ) : null}
        {downloadNote && !downloadError ? (
          <p className="esi-tm-machine__download-note" role="status">
            {downloadNote}
          </p>
        ) : null}
      </div>

      {!demoMode ? (
        <>
          <ForkVaultModal
            open={forkOpen}
            onClose={() => setForkOpen(false)}
            parentProjectId={projectId}
            parentTitle={title}
            atStateId={frame.stateId}
            atEventId={frame.oooEventId}
          />
          <ZipVaultModal
            open={zipOpen}
            onClose={() => setZipOpen(false)}
            childProjectId={projectId}
            childTitle={title}
          />
          <TimeMachinePostModal
            open={postOpen}
            onClose={() => setPostOpen(false)}
            projectId={projectId}
            projectTitle={title}
            momentLabel={frame.label}
            previewUrl={frame.previewUrl}
            previewKind={frame.previewKind === "video" ? "video" : frame.previewUrl ? "image" : null}
            stateId={frame.stateId}
            frames={frames}
          />
        </>
      ) : null}
    </div>
  );
}
