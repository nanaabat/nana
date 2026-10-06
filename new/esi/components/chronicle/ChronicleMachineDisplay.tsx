"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { TimeMachineAskButton } from "@/components/ooo/TimeMachineAskButton";
import {
  ChronicleModelOrbit,
  type ChronicleModelRef,
} from "@/components/chronicle/ChronicleModelOrbit";
import { chronicleOrbitScope } from "@/lib/chronicle/chronicle-orbit-memory";
import { ChronicleOrbitPreview } from "@/components/chronicle/ChronicleOrbitPreview";
import { ChronicleVaultReelExport } from "@/components/chronicle/ChronicleVaultReelExport";
import { TimeMachinePostModal } from "@/components/chronicle/TimeMachinePostModal";
import { PublicChronicleScrubber } from "@/components/feed/PublicChronicleScrubber";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { ZipVaultModal } from "@/components/projects/ZipVaultModal";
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
import { warmChronicleWindow } from "@/lib/media/prefetch-project-chronicle";
import {
  CHRONICLE_MOMENT_DRAG_TYPE,
  chronicleMomentDragPayload,
} from "@/lib/projects/line";
import { ComparePastPresentDiff } from "@/components/projects/ComparePastPresentDiff";
import {
  ChronicleChangesOrbit,
  chronicleChangesHasMesh,
} from "@/components/chronicle/ChronicleChangesOrbit";
import { VaultIconButton } from "@/components/vault/VaultIconButton";
import {
  VaultChronicleIcon,
  VaultColorDiffIcon,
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

function isSealFrame(frame: PublicChronicleFrame): boolean {
  return Boolean(frame.isSealTip || frame.sealNote);
}

function shortSheetLabel(name: string): string {
  const base = name.replace(/\.[^.]+$/, "");
  const label = base || name;
  return label.length > 26 ? `${label.slice(0, 24)}…` : label;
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
  /** Immersive vault details stage (quiet chrome, full bleed). */
  stageMode?: boolean;
  /** Hide Moments/Seals toggle when parent chrome already owns it. */
  hideFocusToggle?: boolean;
  /**
   * Vault details center: viewport + filmstrip + scrubber only.
   * No Compare / Refresh / Post / Line dock. Download stays as one quiet control.
   */
  quietChrome?: boolean;
  /**
   * Vault desk: compact top rectangle opens the CAD / still experience.
   * Esc or Close returns to the Moments / Seals stage.
   */
  experienceToggle?: boolean;
  /** Open Seal → Moments drill (vault Chronicle Seals / Seal CAD). */
  onOpenSealMoments?: (frame: PublicChronicleFrame) => void;
  openSealMomentsLabel?: string;
  /**
   * Write a clamped index back to the parent. Vault Chronicle mounts several
   * machines on one index; only the visible one may write, or an empty hidden
   * list snaps the scrubber back to the first moment.
   */
  syncSharedIndex?: boolean;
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

const CHRONICLE_STAGE_KEY = "esi-chronicle-stage";
const stageListeners = new Set<(kind: "still" | "model") => void>();
let stageMemory: "still" | "model" | null = null;

function readChronicleStage(): "still" | "model" {
  if (stageMemory) return stageMemory;
  if (typeof window === "undefined") return "still";
  try {
    stageMemory = sessionStorage.getItem(CHRONICLE_STAGE_KEY) === "model" ? "model" : "still";
  } catch {
    stageMemory = "still";
  }
  return stageMemory;
}

function publishChronicleStage(kind: "still" | "model") {
  stageMemory = kind;
  try {
    sessionStorage.setItem(CHRONICLE_STAGE_KEY, kind);
  } catch {
    /* private mode */
  }
  for (const listener of stageListeners) listener(kind);
}

function frameHasMesh(frame: PublicChronicleFrame): boolean {
  return Boolean(frame.modelRefs?.length || frame.modelUrl);
}

/** Keep the painted still until the next capture is decoded, so the frame does not collapse. */
function HeldStill({
  src,
  alt,
  onError,
}: {
  src: string;
  alt: string;
  onError?: () => void;
}) {
  const [paintSrc, setPaintSrc] = useState(src);

  useLayoutEffect(() => {
    if (!src || src === paintSrc) return;
    let dead = false;
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    const finish = () => {
      if (!dead) setPaintSrc(src);
    };
    if (img.complete && img.naturalWidth > 0) {
      finish();
      return;
    }
    if (typeof img.decode === "function") {
      void img.decode().then(finish).catch(finish);
    } else {
      img.onload = finish;
      img.onerror = finish;
    }
    return () => {
      dead = true;
    };
  }, [src, paintSrc]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={paintSrc}
      alt={alt}
      className="esi-tm-machine__project-img"
      draggable={false}
      onError={onError}
    />
  );
}

function ViewportContent({
  frame,
  versionLabel,
  compact = false,
  quiet = false,
  surface = "auto",
  orbitScope,
  timelineRefs,
}: {
  frame: PublicChronicleFrame;
  versionLabel: string;
  compact?: boolean;
  /** Vault details: no-still fallback is one dim centered line. */
  quiet?: boolean;
  /** auto keeps mesh-when-present. still is the capture. model is the orbit. */
  surface?: "auto" | "still" | "model";
  orbitScope?: string | null;
  timelineRefs?: ChronicleModelRef[][] | null;
}) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const previewSrc = frame.previewUrl && !previewFailed ? frame.previewUrl : null;

  useEffect(() => {
    setPreviewFailed(false);
  }, [frame.previewUrl, frame.stateId]);

  const hasMesh = frameHasMesh(frame);
  const showMesh = surface !== "still" && hasMesh && (surface === "model" || frame.previewKind !== "video");

  if (!showMesh && previewSrc && frame.previewKind === "video") {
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

  if (showMesh) {
    return (
      <ChronicleModelOrbit
        modelUrl={frame.modelUrl}
        modelRefs={frame.modelRefs}
        stillSrc={previewSrc}
        alt={frame.label}
        scope={orbitScope}
        timelineRefs={timelineRefs}
      />
    );
  }

  if (surface === "model" && previewSrc) {
    return (
      <ChronicleOrbitPreview
        src={previewSrc}
        alt={frame.label}
        onError={() => setPreviewFailed(true)}
      />
    );
  }

  if (previewSrc && frame.previewKind !== "video") {
    return (
      <HeldStill
        src={previewSrc}
        alt={frame.label}
        onError={() => setPreviewFailed(true)}
      />
    );
  }

  const ext = frame.ext ?? "3dm";
  const kind = frame.fileKind ?? (frame.eventKind === "action" ? "Rhino command" : "Design file");

  if (quiet) {
    return (
      <div
        key={frame.stateId}
        className="esi-tm-machine__project-file esi-tm-machine__project-file--quiet"
      >
        <p className="esi-tm-machine__quiet-title" title={frame.label}>
          {frame.label || frame.filename || versionLabel}
        </p>
      </div>
    );
  }

  if (frame.eventKind === "action" || !frame.filename) {
    return (
      <div key={frame.stateId} className="esi-tm-machine__project-file esi-tm-machine__project-file--action">
        <p className="esi-tm-machine__file-kind">{compact ? "HISTORY" : "OOO HISTORY"}</p>
        <p className="esi-tm-machine__file-name">{frame.label}</p>
        {frame.actorLabel ? <p className="esi-tm-machine__file-ver">{frame.actorLabel}</p> : null}
        <p className="esi-tm-machine__file-ver">{versionLabel}</p>
        {compact ? null : (
          <p className="esi-tm-machine__viewport-hint">
            No viewport still yet. Pause after a command (or Seal) in Doud so the still can sync,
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
  stageMode = false,
  hideFocusToggle = false,
  quietChrome = false,
  experienceToggle = false,
  onOpenSealMoments,
  openSealMomentsLabel = "Open moments for this Seal",
  syncSharedIndex = true,
}: ChronicleMachineDisplayProps) {
  const filmstripRef = useRef<HTMLDivElement>(null);
  const [forkOpen, setForkOpen] = useState(false);
  const [zipOpen, setZipOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const [sheetFilter, setSheetFilter] = useState("");
  const [localFocus, setLocalFocus] = useState<"moments" | "seals">("moments");
  const [lookingDiff, setLookingDiff] = useState(false);
  const [compareA, setCompareA] = useState(0);
  const [compareB, setCompareB] = useState(0);
  const [assignSide, setAssignSide] = useState<"a" | "b">("b");
  const [colorDiff, setColorDiff] = useState(false);
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [stageKind, setStageKindState] = useState<"still" | "model">("still");
  const setStageKind = (kind: "still" | "model") => {
    setStageKindState(kind);
    publishChronicleStage(kind);
  };
  const isFeed = variant === "feed";
  const [travelFlash, setTravelFlash] = useState(0);

  const focusMode = onHistoryModeChange ? historyMode : localFocus;
  const setFocusMode = (mode: "moments" | "seals") => {
    if (onHistoryModeChange) onHistoryModeChange(mode);
    else setLocalFocus(mode);
  };

  const sheetOptions = useMemo(() => {
    const names = new Set<string>();
    for (const f of frames) {
      const n = frameSheetName(f);
      if (n) names.add(n);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [frames]);

  const sheetKey = sheetOptions.join("\0");

  const sheetStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of frames) {
      const n = frameSheetName(f);
      if (!n) continue;
      map.set(n, (map.get(n) ?? 0) + 1);
    }
    return sheetOptions.map((name) => ({ name, count: map.get(name) ?? 0 }));
  }, [frames, sheetOptions]);

  const sealCountLocal = useMemo(() => frames.filter(isSealFrame).length, [frames]);
  const effectiveSealCount = sealTipCount > 0 ? sealTipCount : sealCountLocal;

  useEffect(() => {
    setLocalFocus("moments");
    setLookingDiff(false);
    setColorDiff(false);
    setAssignSide("b");
    setExperienceOpen(false);
  }, [projectId]);

  useEffect(() => {
    if (!experienceToggle || !experienceOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setExperienceOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [experienceToggle, experienceOpen]);

  useEffect(() => {
    if (sheetOptions.length === 0) {
      setSheetFilter("");
      return;
    }
    // Prefer explicit sheetKey from URL; otherwise keep "all sheets" when many exist
    // so Moments are not filtered empty by a forced first-sheet pick.
    if (sheetKey && sheetOptions.includes(sheetKey)) {
      setSheetFilter(sheetKey);
      return;
    }
    if (sheetOptions.length === 1) {
      setSheetFilter(sheetOptions[0]!);
      return;
    }
    setSheetFilter((prev) => (prev && sheetOptions.includes(prev) ? prev : ""));
  }, [projectId, sheetKey, sheetOptions]);

  const visibleFrames = useMemo(() => {
    let list = sheetFilter
      ? frames.filter((f) => frameSheetName(f) === sheetFilter)
      : frames;
    // Parent (vault embed) already swaps the frame list; only filter locally in studio.
    if (focusMode === "seals" && !onHistoryModeChange) {
      list = list.filter(isSealFrame);
    }
    return list;
  }, [frames, sheetFilter, focusMode, onHistoryModeChange]);

  const sheetTimelines = useMemo(() => {
    const bySheet = new Map<string, ChronicleModelRef[][]>();
    for (const f of visibleFrames) {
      const refs: ChronicleModelRef[] = f.modelRefs?.length
        ? f.modelRefs
        : f.modelUrl
          ? [{ url: f.modelUrl }]
          : [];
      if (refs.length === 0) continue;
      const sheet = frameSheetName(f);
      const list = bySheet.get(sheet);
      if (list) list.push(refs);
      else bySheet.set(sheet, [refs]);
    }
    return bySheet;
  }, [visibleFrames]);
  const orbitPropsFor = (f: PublicChronicleFrame | undefined) =>
    f
      ? {
          orbitScope: chronicleOrbitScope(projectId, frameSheetName(f)),
          timelineRefs: sheetTimelines.get(frameSheetName(f)) ?? null,
        }
      : {};

  const safeIndex = Math.min(index, Math.max(0, visibleFrames.length - 1));
  const frame = visibleFrames[safeIndex];
  const count = visibleFrames.length;
  const title = projectTitle || VAULT_SHEET_COPY.untitledVault;
  const diffPair = lookingDiffIndices(count, compareA, compareB);
  const leftFrame = visibleFrames[diffPair.left] || frame;
  const rightFrame = visibleFrames[diffPair.right] || frame;
  const leftVer = `v${String(diffPair.left + 1).padStart(2, "0")}`;
  const rightVer = `v${String(diffPair.right + 1).padStart(2, "0")}`;
  const leftStill =
    leftFrame && leftFrame.previewKind !== "video" ? chronicleFrameThumbSrc(leftFrame) : null;
  const rightStill =
    rightFrame && rightFrame.previewKind !== "video" ? chronicleFrameThumbSrc(rightFrame) : null;
  const colorDiffMeshReady = Boolean(
    leftFrame &&
      rightFrame &&
      (chronicleChangesHasMesh(leftFrame) || chronicleChangesHasMesh(rightFrame)),
  );
  const colorDiffStillReady = Boolean(leftStill && rightStill && leftStill !== rightStill);
  const colorDiffReady = colorDiffMeshReady || colorDiffStillReady;
  const experienceActive = experienceToggle && experienceOpen;
  useEffect(() => {
    setStageKindState(readChronicleStage());
    const listener = (kind: "still" | "model") => setStageKindState(kind);
    stageListeners.add(listener);
    return () => {
      stageListeners.delete(listener);
    };
  }, []);

  const quietModel = quietChrome && stageKind === "model" && !lookingDiff;
  const quietMesh = quietModel && Boolean(frame && frameHasMesh(frame));
  const quietStill = quietChrome && !quietModel && !lookingDiff;
  const machineClass = `esi-tm-machine esi-tm-machine--chrono${isFeed ? " esi-tm-machine--feed" : ""}${stageMode ? " esi-tm-machine--stage" : ""}${loading ? " esi-tm-machine--loading" : ""}${lookingDiff ? " is-looking" : ""}${lookingDiff && colorDiff ? " is-color-diff" : ""}${experienceToggle ? " esi-tm-machine--experience" : ""}${experienceActive ? " esi-tm-machine--experience-open" : ""}${quietChrome ? " esi-tm-machine--quiet" : ""}${quietModel ? " esi-tm-machine--model" : ""}${quietMesh ? " esi-tm-machine--mesh" : ""}${quietStill ? " esi-tm-machine--still" : ""}`;

  function setScrubIndex(next: number) {
    const clamped = Math.min(Math.max(0, next), Math.max(0, count - 1));
    onIndexChange(clamped);
    if (!lookingDiff) return;
    if (assignSide === "a") setCompareA(clamped);
    else setCompareB(clamped);
  }

  function enterLookingDiff() {
    const a = Math.max(0, safeIndex - 1);
    const b = safeIndex;
    setCompareA(a);
    setCompareB(b === a && count > 1 ? (a === 0 ? 1 : a - 1) : b);
    setAssignSide("b");
    setColorDiff(false);
    setLookingDiff(true);
  }

  useEffect(() => {
    if (count < 2) {
      setLookingDiff(false);
      setColorDiff(false);
    }
  }, [count]);

  useEffect(() => {
    if (!syncSharedIndex) return;
    if (index !== safeIndex) onIndexChange(safeIndex);
  }, [index, safeIndex, onIndexChange, syncSharedIndex]);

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
    warmChronicleWindow(visibleFrames, safeIndex);
  }, [visibleFrames, safeIndex]);

  if (loading) {
    return (
      <div className={machineClass} aria-busy="true">
        <p className="esi-tm-machine__loading">
          {stageMode ? "Loading Chronicle…" : "Loading OOO History…"}
        </p>
      </div>
    );
  }

  if (!frame || count === 0) {
    return (
      <div className={`${machineClass} esi-tm-machine--empty`}>
        <div className="esi-tm-machine__bezel">
          <div className="esi-tm-machine__bezel-left">
            <span className="esi-tm-machine__bezel-label">Vault</span>
            <span className="esi-tm-machine__bezel-vault">{title}</span>
          </div>
          {!hideFocusToggle ? (
            <button
              type="button"
              className="esi-tm-machine__focus-toggle"
              aria-pressed={focusMode === "seals"}
              onClick={() => setFocusMode(focusMode === "moments" ? "seals" : "moments")}
              title={
                focusMode === "moments"
                  ? "Showing moments. Click for seals."
                  : "Showing seals. Click for moments."
              }
            >
              <span className="esi-tm-machine__focus-toggle-mode">
                {focusMode === "moments" ? "Moments" : "Seals"}
              </span>
              <span className="esi-tm-machine__focus-toggle-swap" aria-hidden>
                {focusMode === "moments" ? "Seals" : "Moments"}
              </span>
            </button>
          ) : (
            <span className="esi-tm-machine__bezel-mode" aria-hidden>
              {focusMode === "moments" ? "Moments" : "Seals"}
            </span>
          )}
          <div className="esi-tm-machine__bezel-right" />
        </div>
        {sheetOptions.length > 1 ? (
          <div className="esi-tm-machine__sheets" role="tablist" aria-label="Sheets in this vault">
            <span className="esi-tm-machine__sheets-label">Sheets</span>
            {sheetStats.map((sheet) => (
              <button
                key={sheet.name}
                type="button"
                role="tab"
                aria-selected={sheetFilter === sheet.name}
                className={`esi-tm-machine__sheet-chip${sheetFilter === sheet.name ? " is-active" : ""}`}
                onClick={() => {
                  setSheetFilter(sheet.name);
                  onIndexChange(0);
                }}
                title={sheet.name}
              >
                <span className="esi-tm-machine__sheet-name">{shortSheetLabel(sheet.name)}</span>
                <span className="esi-tm-machine__sheet-count">{sheet.count}</span>
              </button>
            ))}
          </div>
        ) : null}
        <p className="esi-tm-machine__empty-title">{emptyTitle ?? title}</p>
        <p className="esi-tm-machine__empty-copy">
          {focusMode === "seals" && (sealsEmptyCopy || effectiveSealCount === 0)
            ? sealsEmptyCopy ?? "No seals on this sheet yet. Switch to moments, or Seal in Doud."
            : emptyCopy
              ?? "Waiting for first History sync. Connect (dc) in Doud binds a sheet to this vault."}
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
  // Vault details quiet center has no branch chips above the screen.
  const showBranches = branches.length > 1 && onBranchChange && !quietChrome;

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
    <div className={machineClass} aria-label={`Chronicle for ${title}`} data-travel={travelFlash}>
      <div className="esi-tm-machine__bezel">
        <div className="esi-tm-machine__bezel-left">
          <span className="esi-tm-machine__bezel-label">Vault</span>
          <span className="esi-tm-machine__bezel-vault">{title}</span>
        </div>
        {!hideFocusToggle ? (
          <button
            type="button"
            className="esi-tm-machine__focus-toggle"
            aria-pressed={focusMode === "seals"}
            onClick={() => setFocusMode(focusMode === "moments" ? "seals" : "moments")}
            title={
              focusMode === "moments"
                ? effectiveSealCount === 0
                  ? "Showing moments. No seals yet on this vault."
                  : "Showing moments. Click for seals."
                : "Showing seals. Click for moments."
            }
          >
            <span className="esi-tm-machine__focus-toggle-mode">
              {focusMode === "moments" ? "Moments" : "Seals"}
              {focusMode === "seals" && effectiveSealCount > 0 ? (
                <span className="esi-tm-machine__focus-toggle-count"> · {effectiveSealCount}</span>
              ) : null}
            </span>
            <span className="esi-tm-machine__focus-toggle-swap" aria-hidden>
              {focusMode === "moments" ? "Seals" : "Moments"}
            </span>
          </button>
        ) : (
          <span className="esi-tm-machine__bezel-mode" aria-hidden>
            {focusMode === "moments" ? "Moments" : "Seals"}
          </span>
        )}
        <div className="esi-tm-machine__bezel-right">
          {lookingDiff ? (
            <>
              <span className="esi-tm-machine__bezel-ver">
                A {leftFrame?.isSealTip ? "SEAL" : leftVer}
              </span>
              <span className="esi-tm-machine__bezel-sep">/</span>
              <span className="esi-tm-machine__bezel-total">
                B {rightFrame?.isSealTip ? "SEAL" : rightVer}
              </span>
            </>
          ) : (
            <>
              <span className="esi-tm-machine__bezel-ver">{versionLabel}</span>
              <span className="esi-tm-machine__bezel-sep">/</span>
              <span className="esi-tm-machine__bezel-total">{totalLabel}</span>
              {frame.isLatest ? <span className="esi-tm-machine__bezel-now">NOW</span> : null}
            </>
          )}
        </div>
      </div>

      {sheetOptions.length > 1 ? (
        <div className="esi-tm-machine__sheets" role="tablist" aria-label="Sheets in this vault">
          <span className="esi-tm-machine__sheets-label">Sheets</span>
          {sheetStats.map((sheet) => (
            <button
              key={sheet.name}
              type="button"
              role="tab"
              aria-selected={sheetFilter === sheet.name}
              className={`esi-tm-machine__sheet-chip${sheetFilter === sheet.name ? " is-active" : ""}`}
              onClick={() => {
                setSheetFilter(sheet.name);
                onIndexChange(0);
              }}
              title={sheet.name}
            >
              <span className="esi-tm-machine__sheet-name">{shortSheetLabel(sheet.name)}</span>
              <span className="esi-tm-machine__sheet-count">{sheet.count}</span>
            </button>
          ))}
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

      <div className="esi-tm-machine__body">
        <div className="esi-tm-machine__stage">
          <div className="esi-tm-machine__depth" aria-hidden />
          <div
            className="esi-tm-machine__viewport"
            role={experienceToggle && !experienceActive ? "button" : undefined}
            tabIndex={experienceToggle && !experienceActive ? 0 : undefined}
            aria-label={experienceToggle && !experienceActive ? "Open experience" : undefined}
            onClick={
              experienceToggle && !experienceActive && !lookingDiff
                ? () => setExperienceOpen(true)
                : undefined
            }
            onKeyDown={
              experienceToggle && !experienceActive
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExperienceOpen(true);
                    }
                  }
                : undefined
            }
          >
          {experienceToggle && !experienceActive ? (
            <span className="esi-tm-machine__experience-hint">Open experience</span>
          ) : null}
          {experienceActive ? (
            <button
              type="button"
              className="esi-tm-machine__experience-close"
              onClick={(e) => {
                e.stopPropagation();
                setExperienceOpen(false);
              }}
            >
              Close
            </button>
          ) : null}
          {!lookingDiff ? (
            <div className="esi-tm-machine__hud" aria-hidden>
              <span className="esi-tm-machine__hud-ver">{versionLabel}</span>
              <span className="esi-tm-machine__hud-frac">
                {quietChrome
                  ? `${safeIndex + 1} / ${count}`
                  : `${safeIndex + 1} · ${count}`}
              </span>
            </div>
          ) : null}
          {!lookingDiff ? (
            <div
              className="esi-tm-machine__stage-switch"
              role="group"
              aria-label="Still or 3D"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className={`esi-tm-machine__stage-switch-btn${stageKind === "still" ? " is-active" : ""}`}
                aria-pressed={stageKind === "still"}
                onClick={() => setStageKind("still")}
              >
                Still
              </button>
              <button
                type="button"
                className={`esi-tm-machine__stage-switch-btn${stageKind === "model" ? " is-active" : ""}`}
                aria-pressed={stageKind === "model"}
                onClick={() => setStageKind("model")}
              >
                3D
              </button>
            </div>
          ) : null}
          {!lookingDiff && !quietChrome ? (
            <div key={travelFlash} className="esi-tm-machine__travel-flash" aria-hidden />
          ) : null}

          {lookingDiff && leftFrame && rightFrame ? (
            <div
              className={`esi-tm-looking-diff${colorDiff ? " esi-tm-looking-diff--color" : ""}`}
              aria-label="Looking Diff"
            >
              <div
                className={`esi-tm-looking-diff__pane${assignSide === "a" ? " is-assign" : ""}`}
                onClick={() => setAssignSide("a")}
              >
                <div className="esi-tm-looking-diff__head">
                  <span className="esi-tm-looking-diff__tag">A</span>
                  <span className="esi-tm-looking-diff__ver">
                    {leftFrame.isSealTip ? "SEAL" : leftVer}
                  </span>
                  <span className="esi-tm-looking-diff__hint">
                    {assignSide === "a" ? "Selecting" : "Pinned"}
                  </span>
                </div>
                <div className="esi-tm-machine__screen">
                  <ViewportContent
                    frame={leftFrame}
                    versionLabel={leftVer}
                    compact={iconActions}
                    {...orbitPropsFor(leftFrame)}
                  />
                </div>
                <p className="esi-tm-looking-diff__label" title={leftFrame.label}>
                  {leftFrame.label}
                </p>
              </div>
              <div
                className={`esi-tm-looking-diff__pane esi-tm-looking-diff__pane--live${assignSide === "b" ? " is-assign" : ""}`}
                onClick={() => setAssignSide("b")}
              >
                <div className="esi-tm-looking-diff__head">
                  <span className="esi-tm-looking-diff__tag">B</span>
                  <span className="esi-tm-looking-diff__ver">
                    {rightFrame.isSealTip ? "SEAL" : rightVer}
                  </span>
                  <span className="esi-tm-looking-diff__hint">
                    {assignSide === "b" ? "Selecting" : "Pinned"}
                  </span>
                </div>
                <div className="esi-tm-machine__screen">
                  <ViewportContent
                    frame={rightFrame}
                    versionLabel={rightVer}
                    compact={iconActions}
                    {...orbitPropsFor(rightFrame)}
                  />
                </div>
                <p className="esi-tm-looking-diff__label" title={rightFrame.label}>
                  {rightFrame.label}
                </p>
              </div>
              {colorDiff ? (
                <div className="esi-tm-looking-diff__color" aria-label="Color changes A to B">
                  <div className="esi-tm-looking-diff__color-head">
                    <span className="esi-tm-looking-diff__color-title">Changes</span>
                    <span className="esi-tm-looking-diff__legend">
                      <i className="is-add" /> Added
                      <i className="is-del" /> Removed
                      <i className="is-same" /> Same
                      <i className="is-chg" /> Moved
                    </span>
                  </div>
                  {colorDiffMeshReady && leftFrame && rightFrame ? (
                    <div className="esi-tm-looking-diff__orbit">
                      <ChronicleChangesOrbit
                        pastRefs={leftFrame.modelRefs}
                        presentRefs={rightFrame.modelRefs}
                        pastModelUrl={leftFrame.modelUrl}
                        presentModelUrl={rightFrame.modelUrl}
                        stillSrc={rightStill}
                        alt={`Changes from ${leftFrame.label} to ${rightFrame.label}`}
                      />
                    </div>
                  ) : colorDiffStillReady && leftStill && rightStill ? (
                    <ComparePastPresentDiff
                      pastUrl={leftStill}
                      presentUrl={rightStill}
                      fill
                      maxWidth={1100}
                      canvasClassName="esi-tm-looking-diff__map-canvas"
                    />
                  ) : (
                    <p className="esi-tm-looking-diff__color-empty">
                      Need display meshes or two different viewport stills. Scrub to moments that
                      have captures, or Seal / pause in Doud so stills sync.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="esi-tm-machine__screen">
              <ViewportContent
                frame={frame}
                versionLabel={versionLabel}
                compact={iconActions}
                quiet={quietChrome}
                surface={stageKind}
                {...orbitPropsFor(frame)}
              />
            </div>
          )}

          <div
            className={`esi-tm-machine__screen-meta${lookingDiff ? " esi-tm-machine__screen-meta--compare" : ""}`}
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
            {lookingDiff && leftFrame && rightFrame ? (
              <>
                <p className="esi-tm-machine__moment-title esi-tm-machine__moment-title--compare">
                  <span className="esi-tm-machine__compare-side">
                    <em>A</em> {leftFrame.isSealTip ? "SEAL" : leftVer}
                  </span>
                  <span className="esi-tm-machine__compare-vs" aria-hidden>
                    vs
                  </span>
                  <span className="esi-tm-machine__compare-side">
                    <em>B</em> {rightFrame.isSealTip ? "SEAL" : rightVer}
                  </span>
                </p>
                <p className="esi-tm-machine__moment-time">
                  Click A or B, then pick a moment or seal on the strip
                  {colorDiff ? " · Changes on" : ""}
                  {frame.actorLabel ? ` · ${frame.actorLabel}` : ""}
                  {` · ${formatRelativeTime(frame.createdAt)}`}
                </p>
              </>
            ) : (
              <>
                <p className="esi-tm-machine__moment-title">
                  {frame.isSealTip ? `◆ ${frame.label}` : frame.label}
                </p>
                {frame.sealNote && frame.isSealTip && !quietChrome ? (
                  <p className="esi-tm-machine__moment-time">Seal note · {frame.sealNote}</p>
                ) : null}
                <p className="esi-tm-machine__moment-time">
                  {frame.actorLabel ? `${frame.actorLabel} · ` : ""}
                  {formatRelativeTime(frame.createdAt)}
                </p>
                {quietChrome && !demoMode ? (
                  <button
                    type="button"
                    className="esi-tm-machine__quiet-dl"
                    disabled={!frame.canDownload || downloadBusy}
                    title={
                      frame.canDownload
                        ? frame.isSealTip
                          ? `Save CAD up to this Seal (${frame.downloadFilename ?? "CAD"})`
                          : `Save exact CAD (${frame.downloadFilename ?? "CAD"})`
                        : "Seal or Save in Doud while connected, then Refresh"
                    }
                    onClick={() => void onDownloadExact()}
                  >
                    {downloadBusy ? "…" : "Download"}
                  </button>
                ) : null}
              </>
            )}
          </div>
          </div>
          <div
            className="esi-tm-machine__progress"
            aria-hidden
            style={{
              ["--esi-tm-progress" as string]: count > 1 ? `${(safeIndex / (count - 1)) * 100}%` : "0%",
            }}
          />
        </div>
      </div>

      <div className="esi-tm-machine__reel">
        <div ref={filmstripRef} className="esi-tm-machine__filmstrip" role="list" aria-label="Time Machine steps">
        {visibleFrames.map((f, i) => {
          const ver = `v${String(i + 1).padStart(2, "0")}`;
          const isActive = i === safeIndex;
          const isCompareA = lookingDiff && i === diffPair.left;
          const isCompareB = lookingDiff && i === diffPair.right;
          return (
            <button
              key={f.oooEventId ?? f.stateId}
              type="button"
              role="listitem"
              className={`esi-tm-machine__frame${isActive ? " is-active" : ""}${f.isLatest ? " is-current" : ""}${f.isSealTip ? " is-seal" : ""}${isCompareA ? " is-compare-a" : ""}${isCompareB ? " is-compare-b" : ""}`}
              onClick={() => setScrubIndex(i)}
              onDoubleClick={() => {
                if (!demoMode && onOpenSealMoments && f.isSealTip) onOpenSealMoments(f);
              }}
              title={
                lookingDiff
                  ? `Set ${assignSide.toUpperCase()} to ${f.isSealTip ? "SEAL" : ver}`
                  : demoMode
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
                {isCompareA ? "A" : isCompareB ? "B" : f.isSealTip ? "SEAL" : ver}
              </span>
              <FrameThumb frame={f} />
            </button>
          );
        })}
        </div>
      </div>

      <div className="esi-tm-machine__voyage">
        <PublicChronicleScrubber
          frames={visibleFrames}
          index={safeIndex}
          onIndexChange={setScrubIndex}
          hideHint
          voyage
        />
      </div>

      {quietChrome ? (
        <div className="esi-tm-machine__readout esi-tm-machine__readout--quiet">
          {newSealNotice ? (
            <p className="esi-tm-machine__download-note" role="status">
              {newSealNotice}
            </p>
          ) : null}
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
      ) : (
      <div className="esi-tm-machine__readout esi-tm-machine__readout--icons esi-tm-machine__readout--dock">
        {newSealNotice ? (
          <p className="esi-tm-machine__download-note" role="status">
            {newSealNotice}
          </p>
        ) : null}
        <div
          className="esi-tm-machine__readout-actions esi-tm-machine__readout-actions--icons esi-tm-machine__action-dock"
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
              if (lookingDiff) {
                setLookingDiff(false);
                setColorDiff(false);
              } else {
                enterLookingDiff();
              }
            }}
          />
          {lookingDiff ? (
            <>
              <VaultIconButton
                label="Pin A"
                icon={<VaultLookingDiffIcon />}
                title="Lock left pane (A) to the current strip pick"
                showLabel
                active={assignSide === "a"}
                onClick={() => {
                  setCompareA(safeIndex);
                  setAssignSide("b");
                }}
              />
              <VaultIconButton
                label="Pin B"
                icon={<VaultLookingDiffIcon />}
                title="Lock right pane (B) to the current strip pick"
                showLabel
                active={assignSide === "b"}
                onClick={() => {
                  setCompareB(safeIndex);
                  setAssignSide("a");
                }}
              />
              <VaultIconButton
                label="Changes"
                icon={<VaultColorDiffIcon />}
                title={
                  colorDiff
                    ? "Hide Changes (orbit off)"
                    : "Show Changes: orange added, slate removed, cream same. Drag to orbit when meshes exist."
                }
                showLabel
                active={colorDiff}
                onClick={() => setColorDiff((v) => !v)}
              />
            </>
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
                  : "Seal or Save in Doud while connected, then Refresh"
              }
              showLabel
              disabled={!frame.canDownload || downloadBusy}
              onClick={() => void onDownloadExact()}
            />
          ) : null}
          {!demoMode ? (
            <VaultIconButton
              label={downloadBusy ? "…" : "Open"}
              icon={<VaultOpenCadIcon />}
              title={frame.openInCadLabel || "Open exact geometry in CAD"}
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
      )}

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
