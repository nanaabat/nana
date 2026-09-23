"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { VaultSheetChronicleGrid } from "@/components/chronicle/VaultSheetChronicleGrid";
import { VaultChronicleStillsGrid } from "@/components/chronicle/VaultChronicleStillsGrid";
import { ProjectMemoryPanel } from "@/components/projects/ProjectMemoryPanel";
import {
  CHRONICLE_PRIMARY_MODES,
  CHRONICLE_VIEW_MODES,
  chronicleViewModeLabel,
  frameSheetKey,
  framesFromSealMoments,
  momentFrames,
  resolveChronicleViewMode,
  sealFramesForSheet,
  sealTipFrames,
  sealsToChronicleFrames,
  stillFrames,
  type ChronicleViewMode,
  type VaultSheetChronicleCard,
} from "@/lib/chronicle/vault-chronicle-depths";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  prefetchProjectChronicle,
  scheduleChronicleIdle,
  vaultChronicleWarmScope,
} from "@/lib/media/prefetch-project-chronicle";
import {
  getWarmManifest,
  setWarmManifest,
  warmAround,
} from "@/lib/media/warm-cache";
import type { EchoSeal } from "@/types/ooo-echo-seal";
import type { OooMoment } from "@/types/ooo-moment";

type Props = {
  projectId: string;
  projectTitle: string;
  forkParentId?: string | null;
  onProjectChanged?: () => void;
};

type CachedChronicle = {
  frames: PublicChronicleFrame[];
  branches: string[];
};

type DepthCache = Partial<Record<ChronicleViewMode, PublicChronicleFrame[]>>;

function ChronicleEditorSplit({
  previewOpen,
  previewTitle,
  onOpenPreview,
  onClosePreview,
  stills,
  machine,
}: {
  previewOpen: boolean;
  previewTitle: string;
  onOpenPreview: () => void;
  onClosePreview: () => void;
  stills: ReactNode;
  machine: ReactNode;
}) {
  return (
    <div className={`esi-vault-editor-split${previewOpen ? " is-preview-open" : ""}`}>
      <div className="esi-vault-editor__file">
        {previewOpen ? null : (
          <div className="esi-vault-editor__file-bar">
            <button
              type="button"
              className="esi-vault-editor__open-preview"
              onClick={onOpenPreview}
            >
              Open experience
            </button>
          </div>
        )}
        <div className="esi-vault-editor__stills">{stills}</div>
      </div>
      {previewOpen ? (
        <aside className="esi-vault-editor__preview" aria-label="Experience">
          <div className="esi-vault-editor__preview-bar">
            <span className="esi-vault-editor__preview-title">{previewTitle}</span>
            <button
              type="button"
              className="esi-vault-editor__preview-close"
              onClick={onClosePreview}
              aria-label="Close experience"
            >
              ×
            </button>
          </div>
          <div className="esi-vault-editor__preview-body">{machine}</div>
        </aside>
      ) : null}
    </div>
  );
}

/**
 * Vault Chronicle desk:
 * Sheets → Seals → Moments (Open Seal drill), plus Stills and Seal CAD modes.
 * Instagram-style: mode panels stay mounted; chronicle prefetches on mount / hover.
 */
export function VaultChroniclePanel({
  projectId,
  projectTitle,
  forkParentId = null,
  onProjectChanged,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const viewParam = searchParams.get("view");
  const depthParam = searchParams.get("depth");
  const sheetParam = searchParams.get("sheet")?.trim() || "";
  const sealParam = searchParams.get("seal")?.trim() || "";

  const viewMode = resolveChronicleViewMode({
    view: viewParam || "moments",
    depth: depthParam,
    sheet: sheetParam,
    seal: sealParam,
  });

  const sealDrill = Boolean(sheetParam && sealParam && viewMode === "moments");
  const previewOpen = searchParams.get("preview") === "experience";

  const [allFrames, setAllFrames] = useState<PublicChronicleFrame[]>([]);
  const [branches, setBranches] = useState<string[]>(["main"]);
  const [activeBranch, setActiveBranch] = useState("main");
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [newSealNotice, setNewSealNotice] = useState<string | null>(null);
  const [showMemory, setShowMemory] = useState(false);
  const [sheets, setSheets] = useState<VaultSheetChronicleCard[]>([]);
  const [oooVaultId, setOooVaultId] = useState<string | null>(null);
  const [depthByMode, setDepthByMode] = useState<DepthCache>({});
  const [depthLoading, setDepthLoading] = useState(false);
  const [sealLabel, setSealLabel] = useState<string | null>(null);
  const [visitedModes, setVisitedModes] = useState<Partial<Record<ChronicleViewMode, boolean>>>({
    sheets: true,
    moments: true,
    seals: true,
  });
  const prevCountRef = useRef(0);
  const depthRequestRef = useRef(0);
  const atTipRef = useRef(true);
  const depthByModeRef = useRef(depthByMode);
  depthByModeRef.current = depthByMode;

  const scope = vaultChronicleWarmScope(projectId, activeBranch);

  const writeUrl = useCallback(
    (next: {
      view: ChronicleViewMode;
      sheet?: string;
      seal?: string;
      /** Keep depth=moments when drilling Open Seal → Moments. */
      sealDrill?: boolean;
    }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", "chronicle");
      params.set("view", next.view);

      if (next.view === "sheets") {
        params.delete("depth");
        params.delete("sheet");
        params.delete("seal");
        params.delete("preview");
      } else if (next.sealDrill && next.sheet && next.seal) {
        params.set("depth", "moments");
        params.set("sheet", next.sheet);
        params.set("seal", next.seal);
      } else {
        params.delete("depth");
        if (next.sheet) params.set("sheet", next.sheet);
        else params.delete("sheet");
        params.delete("seal");
      }

      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const setPreview = useCallback(
    (open: boolean) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", "chronicle");
      if (open) params.set("preview", "experience");
      else params.delete("preview");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    if (!previewOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPreview(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewOpen, setPreview]);

  const loadBase = useCallback(
    async (opts?: { quiet?: boolean }) => {
      const quiet = Boolean(opts?.quiet);
      if (!quiet) setRefreshing(true);
      try {
        const [chroniclePayload, sheetsRes] = await Promise.all([
          prefetchProjectChronicle(projectId, {
            branch: activeBranch,
            force: true,
          }),
          fetch(`/api/projects/${encodeURIComponent(projectId)}/sheets`, {
            credentials: "include",
            cache: "no-store",
          }),
        ]);

        if (chroniclePayload) {
          const nextFrames = chroniclePayload.frames;
          const nextBranches = chroniclePayload.branches.length
            ? chroniclePayload.branches
            : ["main"];
          setBranches(nextBranches);
          setAllFrames(nextFrames);
          setWarmManifest(scope, { frames: nextFrames, branches: nextBranches });

          const prev = prevCountRef.current;
          const grew = nextFrames.length > prev && prev > 0;
          prevCountRef.current = nextFrames.length;
          if (grew) {
            const tip = nextFrames[nextFrames.length - 1];
            const label = tip?.label || tip?.filename || "New moment";
            setNewSealNotice(`${tip?.isSealTip ? "New Seal" : "New moment"} · ${label}`);
            atTipRef.current = true;
          }

          warmAround(
            nextFrames.map((f) => ({ id: f.oooEventId ?? f.stateId, previewUrl: f.previewUrl })),
            nextFrames.length > 0 ? nextFrames.length - 1 : 0,
          );
        }

        if (sheetsRes.ok) {
          const sJson = (await sheetsRes.json().catch(() => ({}))) as {
            sheets?: VaultSheetChronicleCard[];
            ooo_vault_id?: string | null;
            vault_id?: string | null;
          };
          const nextSheets = Array.isArray(sJson.sheets) ? sJson.sheets : [];
          setSheets(nextSheets);
          const linkId = sJson.ooo_vault_id || sJson.vault_id || nextSheets[0]?.ooo_vault_id;
          if (linkId) setOooVaultId(String(linkId));
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [projectId, activeBranch, scope],
  );

  useEffect(() => {
    const cached = getWarmManifest<CachedChronicle>(scope);
    if (cached?.frames?.length) {
      setAllFrames(cached.frames);
      if (cached.branches?.length) setBranches(cached.branches);
      setIndex(Math.max(0, cached.frames.length - 1));
      prevCountRef.current = cached.frames.length;
      setLoading(false);
      warmAround(
        cached.frames.map((f) => ({ id: f.oooEventId ?? f.stateId, previewUrl: f.previewUrl })),
        cached.frames.length - 1,
      );
    } else {
      prevCountRef.current = 0;
      setLoading(true);
    }
    void loadBase({ quiet: Boolean(cached?.frames?.length) });
  }, [loadBase, scope]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadBase({ quiet: true });
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [loadBase]);

  useEffect(() => {
    function onFocus() {
      if (document.visibilityState === "visible") void loadBase({ quiet: true });
    }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [loadBase]);

  // Mark active mode visited; idle-warm Seals + Moments panels after first paint.
  useEffect(() => {
    setVisitedModes((prev) => (prev[viewMode] ? prev : { ...prev, [viewMode]: true }));
  }, [viewMode]);

  useEffect(() => {
    return scheduleChronicleIdle(() => {
      setVisitedModes((prev) => ({
        ...prev,
        sheets: true,
        seals: true,
        moments: true,
        stills: prev.stills ?? false,
        seal3d: prev.seal3d ?? false,
      }));
      void prefetchProjectChronicle(projectId, { branch: activeBranch, cacheOnlyMiss: true });
    });
  }, [projectId, activeBranch]);

  const resolveDepthFrames = useCallback(
    async (mode: ChronicleViewMode): Promise<{ frames: PublicChronicleFrame[]; label: string | null }> => {
      if (mode === "sheets") {
        return { frames: [], label: null };
      }

      if (mode === "stills") {
        return { frames: stillFrames(allFrames, sheetParam || null), label: null };
      }

      if (mode === "seal3d") {
        if (oooVaultId) {
          const qs = new URLSearchParams({ vault_id: oooVaultId });
          if (sheetParam) qs.set("sheet_id", sheetParam);
          const res = await fetch(`/api/ooo/seals?${qs}`, {
            credentials: "include",
            cache: "no-store",
          });
          if (res.ok) {
            const json = (await res.json().catch(() => ({}))) as { seals?: EchoSeal[] };
            const seals = Array.isArray(json.seals) ? json.seals : [];
            if (seals.length > 0) {
              return {
                frames: sealsToChronicleFrames({
                  projectId,
                  seals,
                  existingFrames: allFrames,
                }),
                label: null,
              };
            }
          }
        }
        return { frames: sealTipFrames(allFrames, sheetParam || null), label: null };
      }

      if (mode === "seals") {
        if (oooVaultId) {
          const qs = new URLSearchParams({ vault_id: oooVaultId });
          if (sheetParam) qs.set("sheet_id", sheetParam);
          const res = await fetch(`/api/ooo/seals?${qs}`, {
            credentials: "include",
            cache: "no-store",
          });
          if (res.ok) {
            const json = (await res.json().catch(() => ({}))) as { seals?: EchoSeal[] };
            const seals = Array.isArray(json.seals) ? json.seals : [];
            if (seals.length > 0) {
              return {
                frames: sealsToChronicleFrames({
                  projectId,
                  seals,
                  existingFrames: allFrames,
                }),
                label: null,
              };
            }
          }
        }
        const fallback = sheetParam
          ? sealFramesForSheet(allFrames, sheetParam)
          : sealTipFrames(allFrames, null);
        return { frames: fallback, label: null };
      }

      // moments
      if (sealDrill && oooVaultId && sealParam) {
        const res = await fetch(
          `/api/ooo/seals?vault_id=${encodeURIComponent(oooVaultId)}&record_id=${encodeURIComponent(sealParam)}`,
          { credentials: "include", cache: "no-store" },
        );
        if (res.ok) {
          const json = (await res.json().catch(() => ({}))) as {
            seal?: EchoSeal;
            moments?: OooMoment[];
          };
          if (json.seal && Array.isArray(json.moments)) {
            return {
              frames: framesFromSealMoments({
                projectId,
                moments: json.moments,
                seal: json.seal,
                existingFrames: allFrames,
              }),
              label: json.seal.name || "Seal",
            };
          }
        }
      }

      return {
        frames: momentFrames(allFrames, sheetParam || null),
        label: sealDrill ? "Moments" : null,
      };
    },
    [allFrames, oooVaultId, projectId, sealDrill, sealParam, sheetParam],
  );

  const loadDepth = useCallback(async () => {
    const request = ++depthRequestRef.current;
    const hasCached = Boolean(depthByModeRef.current[viewMode]?.length);
    // Soft: only show full loading when this mode has nothing to paint.
    if (!hasCached && viewMode !== "sheets") setDepthLoading(true);
    try {
      const { frames, label } = await resolveDepthFrames(viewMode);
      if (request !== depthRequestRef.current) return;
      setDepthByMode((prev) => ({ ...prev, [viewMode]: frames }));
      // Preserve scrub index when we already have frames (quiet poll / compare).
      setIndex((prev) => {
        if (hasCached && frames.length > 0) {
          return Math.min(prev, frames.length - 1);
        }
        return Math.max(0, frames.length - 1);
      });
      setSealLabel(label);
    } finally {
      if (request === depthRequestRef.current) setDepthLoading(false);
    }
  }, [resolveDepthFrames, viewMode]);

  useEffect(() => {
    void loadDepth();
    return () => {
      depthRequestRef.current += 1;
    };
  }, [loadDepth]);

  // Prefetch sibling mode depths when Moments/Seals hover or idle.
  const warmModeDepth = useCallback(
    async (mode: ChronicleViewMode) => {
      if (mode === "sheets") return;
      const { frames } = await resolveDepthFrames(mode);
      setDepthByMode((prev) => (prev[mode]?.length ? prev : { ...prev, [mode]: frames }));
      setVisitedModes((prev) => (prev[mode] ? prev : { ...prev, [mode]: true }));
      if (frames.length) {
        warmAround(
          frames.map((f) => ({ id: f.oooEventId ?? f.stateId, previewUrl: f.previewUrl })),
          frames.length - 1,
        );
      }
    },
    [resolveDepthFrames],
  );

  const stillList = useMemo(
    () => stillFrames(allFrames, sheetParam || null),
    [allFrames, sheetParam],
  );

  const depthFrames = depthByMode[viewMode] ?? [];

  function onIndexChange(next: number) {
    setIndex(next);
    atTipRef.current = next >= depthFrames.length - 1;
    if (atTipRef.current) setNewSealNotice(null);
  }

  function openSealFromFrame(frame: PublicChronicleFrame) {
    const tipId = String(frame.oooEventId || "").trim();
    const sheet = sheetParam || frameSheetKey(frame) || sheets[0]?.sheet_key || "";
    if (!tipId || !sheet) return;
    writeUrl({
      view: "moments",
      sheet,
      seal: tipId,
      sealDrill: true,
    });
  }

  function selectMode(mode: ChronicleViewMode) {
    setVisitedModes((prev) => (prev[mode] ? prev : { ...prev, [mode]: true }));
    writeUrl({
      view: mode,
      sheet: mode === "sheets" ? undefined : sheetParam || undefined,
    });
  }

  function onModeIntent(mode: ChronicleViewMode) {
    setVisitedModes((prev) => (prev[mode] ? prev : { ...prev, [mode]: true }));
    void warmModeDepth(mode);
    if (mode === "moments" || mode === "seals") {
      void prefetchProjectChronicle(projectId, { branch: activeBranch });
    }
  }

  const emptyTitle =
    viewMode === "seals"
      ? sheetParam || "Seals"
      : viewMode === "seal3d"
        ? "Seal CAD"
        : viewMode === "stills"
          ? "Stills"
          : sealDrill
            ? sealLabel || "Seal"
            : "Moments";

  const emptyCopy =
    viewMode === "seals"
      ? "No Seals"
      : viewMode === "seal3d"
        ? "No CAD"
        : viewMode === "stills"
          ? "No stills"
          : sealDrill
            ? "No moments"
            : "No moments";

  // Soft: show loading when this depth is empty and still fetching — even if allFrames is warm.
  const machineLoading =
    (loading && allFrames.length === 0) ||
    (depthLoading && depthFrames.length === 0);

  const machineProps = {
    projectId,
    projectTitle,
    frames: depthFrames,
    index,
    onIndexChange,
    variant: "studio" as const,
    loading: machineLoading,
    branches,
    activeBranch,
    onBranchChange: (b: string) => {
      setActiveBranch(b);
      prevCountRef.current = 0;
    },
    forkParentId,
    onRefresh: () => {
      void loadBase({ quiet: false }).then(() => loadDepth());
    },
    refreshing,
    newSealNotice,
    emptyTitle,
    emptyCopy,
    hideEmptyOpenVault: true,
    iconActions: true,
    stageMode: true,
    hideFocusToggle: true,
  };

  return (
    <div className="esi-vault-chronicle esi-vault-stage esi-vault-editor">
      <div className="esi-vault-chronicle__nav">
        {/* Hub owns Moments/Seals segment; keep a quiet sheet crumb here only. */}
        <nav className="esi-vault-chronicle__crumbs" aria-label="Chronicle depth">
          <button
            type="button"
            className={viewMode === "sheets" && !sheetParam ? "is-active" : undefined}
            onClick={() => selectMode("sheets")}
          >
            Sheets
          </button>
          {sheetParam ? (
            <>
              <span aria-hidden> / </span>
              <button
                type="button"
                className={
                  viewMode === "seals" || (viewMode === "moments" && !sealDrill)
                    ? "is-active"
                    : undefined
                }
                onClick={() => writeUrl({ view: "seals", sheet: sheetParam })}
              >
                {sheetParam}
              </button>
            </>
          ) : null}
          {sealDrill && sealParam ? (
            <>
              <span aria-hidden> / </span>
              <span className="is-active">{sealLabel || "Seal"}</span>
            </>
          ) : null}
        </nav>

        {(CHRONICLE_VIEW_MODES as readonly string[]).includes(viewMode) &&
        !(CHRONICLE_PRIMARY_MODES as readonly string[]).includes(viewMode) &&
        viewMode !== "sheets" ? (
          <p className="esi-vault-chronicle__legacy-mode">{chronicleViewModeLabel(viewMode)}</p>
        ) : null}
      </div>

      <div className="esi-vault-chronicle__keepalive" data-active-view={viewMode}>
        {(visitedModes.sheets || viewMode === "sheets") ? (
          <div
            className={`esi-vault-chronicle__panel${viewMode === "sheets" ? " is-active" : " is-hidden"}`}
            aria-hidden={viewMode !== "sheets"}
            inert={viewMode !== "sheets" || undefined}
            data-view="sheets"
          >
            <VaultSheetChronicleGrid
              sheets={sheets}
              loading={loading && sheets.length === 0}
              onOpenSheet={(sheetKey) => {
                setVisitedModes((prev) => ({ ...prev, seals: true }));
                writeUrl({ view: "seals", sheet: sheetKey });
              }}
            />
          </div>
        ) : null}

        {(visitedModes.stills || viewMode === "stills") ? (
          <div
            className={`esi-vault-chronicle__panel${viewMode === "stills" ? " is-active" : " is-hidden"}`}
            aria-hidden={viewMode !== "stills"}
            inert={viewMode !== "stills" || undefined}
            data-view="stills"
          >
            <div className="esi-vault-chronicle__stills-wrap">
              <VaultChronicleStillsGrid
                frames={stillList}
                loading={machineLoading}
                activeStateId={(depthByMode.stills ?? stillList)[index]?.stateId}
                onSelect={(i) => {
                  onIndexChange(i);
                  setDepthByMode((prev) => ({ ...prev, stills: stillList }));
                }}
              />
              {stillList.length > 0 ? (
                <ChronicleMachineDisplay
                  {...machineProps}
                  frames={depthByMode.stills ?? stillList}
                  onOpenSealMoments={openSealFromFrame}
                />
              ) : null}
            </div>
          </div>
        ) : null}

        {(visitedModes.seals || viewMode === "seals") ? (
          <div
            className={`esi-vault-chronicle__panel${viewMode === "seals" ? " is-active" : " is-hidden"}`}
            aria-hidden={viewMode !== "seals"}
            inert={viewMode !== "seals" || undefined}
            data-view="seals"
          >
            <ChronicleEditorSplit
              previewOpen={previewOpen}
              previewTitle={projectTitle}
              onOpenPreview={() => setPreview(true)}
              onClosePreview={() => setPreview(false)}
              stills={
                <VaultChronicleStillsGrid
                  frames={depthByMode.seals ?? []}
                  loading={
                    (loading || (viewMode === "seals" && depthLoading)) &&
                    !(depthByMode.seals?.length)
                  }
                  activeStateId={(depthByMode.seals ?? [])[index]?.stateId}
                  onSelect={onIndexChange}
                  onOpen={(i) => {
                    onIndexChange(i);
                    setPreview(true);
                  }}
                  emptyTitle="No Seals"
                  emptyCopy="Seal in Dood, then Refresh. Click a Seal to select it. Open experience (or double-click) for the CAD screen beside this file."
                />
              }
              machine={
                <ChronicleMachineDisplay
                  {...machineProps}
                  frames={depthByMode.seals ?? []}
                  emptyTitle={sheetParam || "Seals"}
                  emptyCopy="No Seals"
                  loading={
                    (loading || (viewMode === "seals" && depthLoading)) &&
                    !(depthByMode.seals?.length) &&
                    allFrames.length === 0
                  }
                  onOpenSealMoments={openSealFromFrame}
                  openSealMomentsLabel="Moments"
                />
              }
            />
          </div>
        ) : null}

        {(visitedModes.moments || viewMode === "moments") ? (
          <div
            className={`esi-vault-chronicle__panel${viewMode === "moments" ? " is-active" : " is-hidden"}`}
            aria-hidden={viewMode !== "moments"}
            inert={viewMode !== "moments" || undefined}
            data-view="moments"
          >
            <ChronicleEditorSplit
              previewOpen={previewOpen}
              previewTitle={projectTitle}
              onOpenPreview={() => setPreview(true)}
              onClosePreview={() => setPreview(false)}
              stills={
                <VaultChronicleStillsGrid
                  frames={depthByMode.moments ?? []}
                  loading={
                    (loading || (viewMode === "moments" && depthLoading)) &&
                    !(depthByMode.moments?.length)
                  }
                  activeStateId={(depthByMode.moments ?? [])[index]?.stateId}
                  onSelect={onIndexChange}
                  onOpen={(i) => {
                    onIndexChange(i);
                    setPreview(true);
                  }}
                  emptyTitle="No moments"
                  emptyCopy="Model in Dood, pause, then Refresh. Click a moment still to select it. Open experience (or double-click) for the CAD screen beside this file."
                />
              }
              machine={
                <ChronicleMachineDisplay
                  {...machineProps}
                  frames={depthByMode.moments ?? []}
                  emptyTitle={
                    sealDrill ? sealLabel || "Seal" : "Moments"
                  }
                  emptyCopy="No moments"
                  loading={
                    (loading || (viewMode === "moments" && depthLoading)) &&
                    !(depthByMode.moments?.length) &&
                    allFrames.length === 0
                  }
                />
              }
            />
          </div>
        ) : null}

        {(visitedModes.seal3d || viewMode === "seal3d") ? (
          <div
            className={`esi-vault-chronicle__panel${viewMode === "seal3d" ? " is-active" : " is-hidden"}`}
            aria-hidden={viewMode !== "seal3d"}
            inert={viewMode !== "seal3d" || undefined}
            data-view="seal3d"
          >
            <ChronicleMachineDisplay
              {...machineProps}
              frames={depthByMode.seal3d ?? []}
              emptyTitle="Seal CAD"
              emptyCopy="No CAD"
              loading={
                (loading || (viewMode === "seal3d" && depthLoading)) &&
                !(depthByMode.seal3d?.length) &&
                allFrames.length === 0
              }
              onOpenSealMoments={openSealFromFrame}
              openSealMomentsLabel="Moments"
            />
          </div>
        ) : null}
      </div>

      {(viewMode === "seals" || viewMode === "seal3d") &&
      depthFrames[index]?.isSealTip ? (
        <div className="esi-vault-chronicle__open-seal">
          <button
            type="button"
            className="esi-vault-desk__btn esi-vault-desk__btn--primary"
            onClick={() => openSealFromFrame(depthFrames[index])}
          >
            Moments
          </button>
        </div>
      ) : null}

      <div className="esi-vault-chronicle__memory">
        <button
          type="button"
          className="esi-vault-desk__chip"
          onClick={() => setShowMemory((v) => !v)}
        >
          {showMemory ? "Hide" : "Records"}
        </button>
        {showMemory ? (
          <ProjectMemoryPanel projectId={projectId} onProjectChanged={onProjectChanged} />
        ) : null}
      </div>
    </div>
  );
}
