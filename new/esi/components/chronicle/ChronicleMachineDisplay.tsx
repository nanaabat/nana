"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TimeMachineAskButton } from "@/components/ooo/TimeMachineAskButton";
import { ChronicleVaultReelExport } from "@/components/chronicle/ChronicleVaultReelExport";
import { TimeMachinePostModal } from "@/components/chronicle/TimeMachinePostModal";
import { PublicChronicleScrubber } from "@/components/feed/PublicChronicleScrubber";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { ZipVaultModal } from "@/components/projects/ZipVaultModal";
import { ForkIcon, ZipIcon } from "@/components/icons/ForkZipIcons";
import { TimeMachineEngineDial } from "@/components/studio/TimeMachineEngineDial";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  downloadChronicleExactCad,
  downloadVaultPackage,
  fetchTipCadReadiness,
  openChronicleInCad,
  type TipCadLiveReadiness,
} from "@/lib/ooo/chronicle-exact-download";
import { VAULT_SHEET_COPY } from "@/lib/ooo/vault-sheet";
import { formatRelativeTime } from "@/lib/utils/format";

function shortProjectId(id: string | null | undefined): string {
  const s = String(id || "").trim();
  if (s.length < 12) return s || "-";
  return `${s.slice(0, 8)}…${s.slice(-4)}`;
}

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
  /** When true, empty state skips the "Open vault" CTA (already on the vault page). */
  hideEmptyOpenVault?: boolean;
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
        <p className="esi-tm-machine__file-kind">OOO HISTORY</p>
        <p className="esi-tm-machine__file-name">{frame.label}</p>
        {frame.actorLabel ? <p className="esi-tm-machine__file-ver">{frame.actorLabel}</p> : null}
        <p className="esi-tm-machine__file-ver">{versionLabel}</p>
        <p className="esi-tm-machine__file-ver">
          No viewport still yet. In Rhino Echo 1.5.93+: Seal once, wait for Chronicle ready
          (file + still), then refresh.
        </p>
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
  hideEmptyOpenVault = false,
}: ChronicleMachineDisplayProps) {
  const filmstripRef = useRef<HTMLDivElement>(null);
  const [forkOpen, setForkOpen] = useState(false);
  const [zipOpen, setZipOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const [sheetFilter, setSheetFilter] = useState("");
  const [tipReadiness, setTipReadiness] = useState<TipCadLiveReadiness | null>(null);
  const [tipReadinessLoading, setTipReadinessLoading] = useState(false);
  const isFeed = variant === "feed";
  const machineClass = `esi-tm-machine${isFeed ? " esi-tm-machine--feed" : ""}${loading ? " esi-tm-machine--loading" : ""}`;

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

  useEffect(() => {
    if (index !== safeIndex) onIndexChange(safeIndex);
  }, [index, safeIndex, onIndexChange]);

  useEffect(() => {
    const strip = filmstripRef.current;
    const active = strip?.querySelector(".esi-tm-machine__frame.is-active");
    if (active instanceof HTMLElement) {
      active.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [safeIndex]);

  useEffect(() => {
    setDownloadError(null);
    setDownloadNote(null);
  }, [safeIndex, frame?.stateId]);

  useEffect(() => {
    if (demoMode || !projectId?.trim()) {
      setTipReadiness(null);
      return;
    }
    let cancelled = false;
    setTipReadinessLoading(true);
    void fetchTipCadReadiness(projectId)
      .then((r) => {
        if (!cancelled) setTipReadiness(r);
      })
      .catch(() => {
        if (!cancelled) {
          setTipReadiness({
            tip_ready: false,
            tip_state_id: null,
            tip_filename: null,
            project_id: projectId,
            ooo_vault_id: null,
            reason: "no_tip_on_project",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setTipReadinessLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [demoMode, projectId, frames.length, frame?.oooEventId, frame?.stateId]);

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
        <p className="esi-tm-machine__empty-title">{emptyTitle ?? title}</p>
        <p className="esi-tm-machine__empty-copy">
          {emptyCopy
            ?? "Waiting for first History sync. In Rhino, OooConnect binds a sheet to this vault."}
        </p>
        {!demoMode && !hideEmptyOpenVault ? (
          <Link href={`/projects/${projectId}`} className="esi-workspace__cta esi-workspace__cta--primary">
            Open vault
          </Link>
        ) : null}
      </div>
    );
  }

  const versionLabel = `v${String(safeIndex + 1).padStart(2, "0")}`;
  const totalLabel = `v${String(count).padStart(2, "0")}`;
  const dialRotation = count > 1 ? (safeIndex / (count - 1)) * 300 - 150 : -150;
  const momentHref = demoMode ? "#demo-moment" : `/projects/${projectId}#state-${frame.stateId}`;
  const chronicleHref = demoMode ? "/demo/studio" : `/projects/${projectId}#chronicle`;
  const showBranches = branches.length > 1 && onBranchChange;
  const tipReady = Boolean(tipReadiness?.tip_ready && tipReadiness.tip_state_id);
  const exactCadAvailable = Boolean(frame.canDownload) || tipReady;
  const downloadLabel = frame.downloadFilename
    ? `Download ${frame.downloadFilename}`
    : tipReadiness?.tip_filename
      ? `Download ${tipReadiness.tip_filename}`
      : frame.ext
        ? `Download .${frame.ext}`
        : "Download exact CAD";

  const tipBanner = (() => {
    if (demoMode) return null;
    if (tipReadinessLoading && !tipReadiness) {
      return "Checking exact CAD on this vault…";
    }
    if (tipReady) {
      const name = tipReadiness?.tip_filename || "tip file";
      return `Exact CAD ready: ${name} (vault ${shortProjectId(projectId)}). Download uses this tip file.`;
    }
    if (tipReadiness?.reason === "project_missing") {
      return `Vault project missing for exact CAD (${shortProjectId(projectId)}).`;
    }
    return `Waiting for Seal on vault ${shortProjectId(projectId)}. In Rhino Echo 1.5.93+: Seal once, wait for Chronicle ready (file + still), then refresh.`;
  })();

  async function onDownloadExact() {
    if (demoMode || downloadBusy) return;
    setDownloadError(null);
    setDownloadNote(null);
    setDownloadBusy(true);
    try {
      await downloadChronicleExactCad(frame, projectId);
      const name =
        frame.downloadFilename ||
        tipReadiness?.tip_filename ||
        frame.filename ||
        "CAD file";
      setDownloadNote(`Saved ${name} with the original extension.`);
      const next = await fetchTipCadReadiness(projectId).catch(() => null);
      if (next) setTipReadiness(next);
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
      const note = await openChronicleInCad(frame, projectId);
      setDownloadNote(note);
      const next = await fetchTipCadReadiness(projectId).catch(() => null);
      if (next) setTipReadiness(next);
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : "Could not open in CAD");
    } finally {
      setDownloadBusy(false);
    }
  }

  async function onDownloadVault() {
    if (demoMode || downloadBusy) return;
    setDownloadError(null);
    setDownloadNote(null);
    setDownloadBusy(true);
    try {
      const note = await downloadVaultPackage(projectId);
      setDownloadNote(note);
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : "Download vault failed");
    } finally {
      setDownloadBusy(false);
    }
  }

  return (
    <div className={machineClass} aria-label={`OOO History for ${title}`}>
      <div className="esi-tm-machine__bezel">
        <div className="esi-tm-machine__bezel-left">
          <span className="esi-tm-machine__bezel-label">Vault</span>
          <span className="esi-tm-machine__bezel-vault">{title}</span>
        </div>
        {isFeed ? (
          <span className="esi-tm-engine-menu__off">ENG OFF</span>
        ) : (
          <TimeMachineEngineDial projectId={projectId} variant="bezel" />
        )}
        <div className="esi-tm-machine__bezel-right">
          <span className="esi-tm-machine__bezel-ver">{versionLabel}</span>
          <span className="esi-tm-machine__bezel-sep">/</span>
          <span className="esi-tm-machine__bezel-total">{totalLabel}</span>
          {frame.isLatest ? <span className="esi-tm-machine__bezel-now">NOW</span> : null}
        </div>
      </div>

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

      {sheetOptions.length > 1 ? (
        <div className="esi-tm-machine__branch-tabs" role="tablist" aria-label="Sheets in this vault">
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
        </div>
      ) : null}

      {isFeed ? (
        <p className="esi-tm-machine__feed-lede">
          Vault holds many sheets. Scrub History on web; it matches Rhino for the same vault id.
        </p>
      ) : null}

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
            <p className="esi-tm-machine__moment-time">
              {frame.actorLabel ? `${frame.actorLabel} · ` : ""}
              {formatRelativeTime(frame.createdAt)}
            </p>
          </div>
        </div>
      </div>

      <div ref={filmstripRef} className="esi-tm-machine__filmstrip" role="list" aria-label="OOO History steps">
        {visibleFrames.map((f, i) => {
          const ver = `v${String(i + 1).padStart(2, "0")}`;
          const isActive = i === safeIndex;
          return (
            <button
              key={f.oooEventId ?? f.stateId}
              type="button"
              role="listitem"
              className={`esi-tm-machine__frame${isActive ? " is-active" : ""}${f.isLatest ? " is-current" : ""}`}
              onClick={() => onIndexChange(i)}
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
        <PublicChronicleScrubber frames={visibleFrames} index={safeIndex} onIndexChange={onIndexChange} />
      </div>

      <div className={`esi-tm-machine__readout${isFeed ? " esi-tm-machine__readout--feed" : ""}`}>
        <p className="esi-tm-machine__readout-copy">
          {frame.isLatest
            ? "Live tip on this sheet. Modeling syncs as moments; Land / Seal are explicit travel."
            : "Scrub this sheet's History. Same vault id matches Rhino on any paired machine."}
        </p>
        {tipBanner ? (
          <p
            className={`esi-tm-machine__readout-copy${exactCadAvailable ? "" : " esi-tm-machine__download-error"}`}
            role="status"
          >
            {tipBanner}
          </p>
        ) : null}
        <div className="esi-tm-machine__readout-actions">
          <Link href={momentHref} className="esi-workspace__cta esi-workspace__cta--primary">
            {demoMode ? "Preview moment" : "Open moment"}
          </Link>
          {!demoMode ? (
            <button
              type="button"
              className="esi-workspace__cta esi-workspace__cta--primary"
              disabled={downloadBusy}
              title={
                exactCadAvailable
                  ? `Save the exact host file (${frame.downloadFilename || tipReadiness?.tip_filename || "CAD"})`
                  : "Seal in Rhino, wait for Chronicle ready, then try Download (checks tip live)."
              }
              onClick={() => void onDownloadExact()}
            >
              {downloadBusy ? "Preparing…" : downloadLabel}
            </button>
          ) : null}
          {!demoMode ? (
            <button
              type="button"
              className="esi-workspace__cta esi-workspace__cta--primary"
              disabled={downloadBusy}
              title={
                exactCadAvailable
                  ? `Open in Desk / ${frame.openInCadLabel?.replace(/^Open in\s+/i, "") || "CAD"} (does not re-download in the browser)`
                  : "Checks tip CAD live, then opens Desk to launch CAD. Use Download exact to save in the browser."
              }
              onClick={() => void onOpenInCad()}
            >
              {downloadBusy ? "Opening…" : frame.openInCadLabel || "Open in CAD"}
            </button>
          ) : null}
          {!demoMode ? (
            <button
              type="button"
              className="esi-workspace__cta"
              disabled={downloadBusy}
              title="Download tip sheets for this vault. For a full folder + .ooo bind (same PC / other laptop), use Desk Download vault."
              onClick={() => void onDownloadVault()}
            >
              {downloadBusy ? "Preparing…" : "Download vault"}
            </button>
          ) : null}
          {!frame.isLatest && !demoMode ? (
            <Link href={momentHref} className="esi-workspace__cta">
              Restore
            </Link>
          ) : null}
          <Link href={chronicleHref} className="esi-workspace__cta">
            {demoMode ? "All vaults" : "Full Chronicle"}
          </Link>
          {!isFeed ? <TimeMachineAskButton projectId={projectId} /> : null}
          <ChronicleVaultReelExport
            projectTitle={title}
            frames={frames}
            creatorHandle={creatorHandle}
          />
          {!demoMode ? (
            <>
              <button
                type="button"
                className="esi-workspace__cta esi-workspace__cta--primary"
                onClick={() => setPostOpen(true)}
              >
                Post to ii.1
              </button>
              <button
                type="button"
                className="esi-workspace__cta esi-workspace__cta--primary esi-workspace__cta--icon"
                onClick={() => setForkOpen(true)}
              >
                <ForkIcon size={16} />
                <span>Fork</span>
              </button>
              <button
                type="button"
                className="esi-workspace__cta esi-workspace__cta--icon"
                disabled={!forkParentId}
                title={
                  forkParentId
                    ? "Propose rejoining this fork to its parent vault"
                    : "Zip is for forked vaults (rejoin to parent)"
                }
                onClick={() => {
                  if (forkParentId) setZipOpen(true);
                }}
              >
                <ZipIcon size={16} />
                <span>Zip</span>
              </button>
            </>
          ) : null}
          {isFeed ? (
            <Link href={`/projects/${projectId}`} className="esi-workspace__cta">
              Open vault
            </Link>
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
