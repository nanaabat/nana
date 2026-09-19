"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { VaultSheetChronicleGrid } from "@/components/chronicle/VaultSheetChronicleGrid";
import { VaultChronicleStillsGrid } from "@/components/chronicle/VaultChronicleStillsGrid";
import { ProjectMemoryPanel } from "@/components/projects/ProjectMemoryPanel";
import {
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
  getWarmManifest,
  setWarmManifest,
  warmAround,
  warmManifestScope,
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

/**
 * Vault Chronicle desk:
 * Sheets → Seals → Moments (Open Seal drill), plus Stills and Seal CAD modes.
 * WarmCache preloads preview bytes for scrub. Data from chronicle, sheets, and ooo/seals.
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
    view: viewParam,
    depth: depthParam,
    sheet: sheetParam,
    seal: sealParam,
  });

  const sealDrill = Boolean(sheetParam && sealParam && viewMode === "moments");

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
  const [depthFrames, setDepthFrames] = useState<PublicChronicleFrame[]>([]);
  const [depthLoading, setDepthLoading] = useState(false);
  const [sealLabel, setSealLabel] = useState<string | null>(null);
  const prevCountRef = useRef(0);
  const depthRequestRef = useRef(0);
  const atTipRef = useRef(true);

  const scope = warmManifestScope({
    kind: "vault-chronicle",
    projectId,
    branch: activeBranch,
  });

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

  const loadBase = useCallback(
    async (opts?: { quiet?: boolean }) => {
      const quiet = Boolean(opts?.quiet);
      if (!quiet) setRefreshing(true);
      try {
        const qs =
          activeBranch !== "main" ? `?branch=${encodeURIComponent(activeBranch)}` : "";
        const [chronicleRes, sheetsRes] = await Promise.all([
          fetch(`/api/projects/${encodeURIComponent(projectId)}/chronicle${qs}`, {
            credentials: "include",
            cache: "no-store",
          }),
          fetch(`/api/projects/${encodeURIComponent(projectId)}/sheets`, {
            credentials: "include",
            cache: "no-store",
          }),
        ]);

        if (chronicleRes.ok) {
          const json = (await chronicleRes.json().catch(() => ({}))) as {
            frames?: PublicChronicleFrame[];
            branches?: string[];
          };
          const nextFrames = Array.isArray(json.frames) ? json.frames : [];
          const nextBranches = json.branches?.length ? json.branches : ["main"];
          if (json.branches?.length) setBranches(json.branches);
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

  const loadDepth = useCallback(async () => {
    const request = ++depthRequestRef.current;
    if (viewMode === "sheets") {
      if (request !== depthRequestRef.current) return;
      setDepthFrames([]);
      setSealLabel(null);
      return;
    }

    setDepthLoading(true);
    try {
      if (viewMode === "stills") {
        const frames = stillFrames(allFrames, sheetParam || null);
        if (request !== depthRequestRef.current) return;
        setDepthFrames(frames);
        setIndex(Math.max(0, frames.length - 1));
        setSealLabel(null);
        return;
      }

      if (viewMode === "seal3d") {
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
              const frames = sealsToChronicleFrames({
                projectId,
                seals,
                existingFrames: allFrames,
              });
              if (request !== depthRequestRef.current) return;
              setDepthFrames(frames);
              setIndex(Math.max(0, frames.length - 1));
              setSealLabel(null);
              return;
            }
          }
        }
        const fallback = sealTipFrames(allFrames, sheetParam || null);
        if (request !== depthRequestRef.current) return;
        setDepthFrames(fallback);
        setIndex(Math.max(0, fallback.length - 1));
        setSealLabel(null);
        return;
      }

      if (viewMode === "seals") {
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
              const frames = sealsToChronicleFrames({
                projectId,
                seals,
                existingFrames: allFrames,
              });
              if (request !== depthRequestRef.current) return;
              setDepthFrames(frames);
              setIndex(Math.max(0, frames.length - 1));
              setSealLabel(null);
              return;
            }
          }
        }
        const fallback = sheetParam
          ? sealFramesForSheet(allFrames, sheetParam)
          : sealTipFrames(allFrames, null);
        if (request !== depthRequestRef.current) return;
        setDepthFrames(fallback);
        setIndex(Math.max(0, fallback.length - 1));
        setSealLabel(null);
        return;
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
            const frames = framesFromSealMoments({
              projectId,
              moments: json.moments,
              seal: json.seal,
              existingFrames: allFrames,
            });
            if (request !== depthRequestRef.current) return;
            setDepthFrames(frames);
            setIndex(Math.max(0, frames.length - 1));
            setSealLabel(json.seal.name || "Seal");
            return;
          }
        }
      }

      const fallback = momentFrames(allFrames, sheetParam || null);
      if (request !== depthRequestRef.current) return;
      setDepthFrames(fallback);
      setIndex(Math.max(0, fallback.length - 1));
      setSealLabel(sealDrill ? "Moments" : null);
    } finally {
      if (request === depthRequestRef.current) setDepthLoading(false);
    }
  }, [
    allFrames,
    oooVaultId,
    projectId,
    sealDrill,
    sealParam,
    sheetParam,
    viewMode,
  ]);

  useEffect(() => {
    void loadDepth();
    return () => { depthRequestRef.current += 1; };
  }, [loadDepth]);

  const stillList = useMemo(
    () => stillFrames(allFrames, sheetParam || null),
    [allFrames, sheetParam],
  );

  const kicker = useMemo(() => {
    if (viewMode === "sheets") return "Sheets in this vault";
    if (viewMode === "stills") {
      return sheetParam ? `Stills on ${sheetParam}` : "All stills in this vault";
    }
    if (viewMode === "seal3d") {
      return sheetParam ? `Seal CAD on ${sheetParam}` : "Seal CAD (studio still + Exact CAD)";
    }
    if (viewMode === "seals") {
      return sheetParam ? `Seals on ${sheetParam}` : "Seals in this vault";
    }
    if (sealDrill) return `Moments for ${sealLabel || "this Seal"}`;
    return sheetParam ? `Moments on ${sheetParam}` : "All moments in this vault";
  }, [sealDrill, sealLabel, sheetParam, viewMode]);

  const depthHint = useMemo(() => {
    if (viewMode === "sheets") {
      return "Each card is the last Seal still on that sheet. Open a sheet to scrub its Seals.";
    }
    if (viewMode === "stills") {
      return "Witness and studio stills synced from Dood. Pause after a command or Seal, then Refresh.";
    }
    if (viewMode === "seal3d") {
      return "Studio Seal face with orbit. Download Exact CAD or Open in CAD to Land geometry in Dood. Scrub never Lands.";
    }
    if (viewMode === "seals") {
      return "Scrub Seal tips. Open moments to see the path that led to a Seal.";
    }
    if (sealDrill) {
      return "Witness stills for moments in this Seal. Tip uses the studio Seal face.";
    }
    return "Full History from Dood. Open a Seal from the Seals tab to drill its span.";
  }, [sealDrill, viewMode]);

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

  const showMachine = viewMode !== "sheets";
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
      ? "No Seals yet. Every capture is still a Moment. Switch to Moments, or Seal in Dood while connected, then Refresh."
      : viewMode === "seal3d"
        ? "No Seal tip CAD on web yet. Seal (or Save) in Dood while connected, then Refresh. Geometry rebuild stays Land / Open Exact."
        : viewMode === "stills"
          ? "No viewport stills yet. Pause after a command (or Seal) in Dood, then Refresh."
          : sealDrill
            ? "No moments in this Seal span yet. Model, pause for stills, then Seal."
            : "No moments yet. Bind this vault in Dood, model, then Seal.";

  return (
    <div className="esi-vault-chronicle">
      <div className="esi-vault-chronicle__nav">
        <p className="esi-vault-desk__kicker">{kicker}</p>
        <p className="esi-vault-chronicle__ladder" aria-hidden>
          Sheets → Seals → Moments
        </p>

        <div
          className="esi-vault-chronicle__modes"
          role="tablist"
          aria-label="Chronicle mode"
        >
          {CHRONICLE_VIEW_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={viewMode === mode}
              className={`esi-vault-chronicle__mode${viewMode === mode ? " is-active" : ""}`}
              onClick={() =>
                writeUrl({
                  view: mode,
                  sheet: mode === "sheets" ? undefined : sheetParam || undefined,
                })
              }
            >
              {chronicleViewModeLabel(mode)}
            </button>
          ))}
        </div>

        <nav className="esi-vault-chronicle__crumbs" aria-label="Chronicle depth">
          <button
            type="button"
            className={viewMode === "sheets" && !sheetParam ? "is-active" : undefined}
            onClick={() => writeUrl({ view: "sheets" })}
          >
            Vault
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
        <p className="esi-vault-chronicle__hint">{depthHint}</p>
      </div>

      {viewMode === "sheets" ? (
        <VaultSheetChronicleGrid
          sheets={sheets}
          loading={loading}
          onOpenSheet={(sheetKey) => writeUrl({ view: "seals", sheet: sheetKey })}
        />
      ) : null}

      {viewMode === "stills" ? (
        <div className="esi-vault-chronicle__stills-wrap">
          <VaultChronicleStillsGrid
            frames={stillList}
            loading={loading || depthLoading}
            activeStateId={depthFrames[index]?.stateId}
            onSelect={(i) => {
              onIndexChange(i);
              setDepthFrames(stillList);
            }}
          />
          {stillList.length > 0 ? (
            <ChronicleMachineDisplay
              projectId={projectId}
              projectTitle={projectTitle}
              frames={stillList}
              index={index}
              onIndexChange={onIndexChange}
              variant="studio"
              loading={loading || depthLoading}
              branches={branches}
              activeBranch={activeBranch}
              onBranchChange={(b) => {
                setActiveBranch(b);
                prevCountRef.current = 0;
              }}
              forkParentId={forkParentId}
              onRefresh={() => {
                void loadBase({ quiet: false }).then(() => loadDepth());
              }}
              refreshing={refreshing}
              newSealNotice={newSealNotice}
              emptyTitle={emptyTitle}
              emptyCopy={emptyCopy}
              hideEmptyOpenVault
              iconActions
              onOpenSealMoments={openSealFromFrame}
            />
          ) : null}
        </div>
      ) : null}

      {showMachine && viewMode !== "stills" ? (
        <ChronicleMachineDisplay
          projectId={projectId}
          projectTitle={projectTitle}
          frames={depthFrames}
          index={index}
          onIndexChange={onIndexChange}
          variant="studio"
          loading={loading || depthLoading}
          branches={branches}
          activeBranch={activeBranch}
          onBranchChange={(b) => {
            setActiveBranch(b);
            prevCountRef.current = 0;
          }}
          forkParentId={forkParentId}
          onRefresh={() => {
            void loadBase({ quiet: false }).then(() => loadDepth());
          }}
          refreshing={refreshing}
          newSealNotice={newSealNotice}
          emptyTitle={emptyTitle}
          emptyCopy={emptyCopy}
          hideEmptyOpenVault
          iconActions
          onOpenSealMoments={
            viewMode === "seals" || viewMode === "seal3d" ? openSealFromFrame : undefined
          }
          openSealMomentsLabel="Open moments for this Seal"
        />
      ) : null}

      {(viewMode === "seals" || viewMode === "seal3d") &&
      depthFrames[index]?.isSealTip ? (
        <div className="esi-vault-chronicle__open-seal">
          <button
            type="button"
            className="esi-vault-desk__btn esi-vault-desk__btn--primary"
            onClick={() => openSealFromFrame(depthFrames[index])}
          >
            Open moments for this Seal
          </button>
          {viewMode === "seal3d" ? (
            <p className="esi-vault-chronicle__hint">
              Seal CAD is the Exact host file for this tip. Scrub is preview only. Land / Open Exact
              rebuilds geometry in Dood.
            </p>
          ) : null}
        </div>
      ) : null}

      {(viewMode === "seals" || viewMode === "seal3d") &&
      depthFrames.length > 0 &&
      !depthFrames[index]?.isSealTip ? (
        <p className="esi-vault-chronicle__hint">Select a Seal tip to open its moments.</p>
      ) : null}

      <div className="esi-vault-chronicle__memory">
        <button
          type="button"
          className="esi-vault-desk__chip"
          onClick={() => setShowMemory((v) => !v)}
        >
          {showMemory ? "Hide record panel" : "Record / commit states"}
        </button>
        {showMemory ? (
          <ProjectMemoryPanel projectId={projectId} onProjectChanged={onProjectChanged} />
        ) : null}
      </div>
    </div>
  );
}
