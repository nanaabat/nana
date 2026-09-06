"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { VaultSheetChronicleGrid } from "@/components/chronicle/VaultSheetChronicleGrid";
import { ProjectMemoryPanel } from "@/components/projects/ProjectMemoryPanel";
import {
  framesFromSealMoments,
  sealFramesForSheet,
  sealsToChronicleFrames,
  type ChronicleDepth,
  type VaultSheetChronicleCard,
} from "@/lib/chronicle/vault-chronicle-depths";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { EchoSeal } from "@/types/ooo-echo-seal";
import type { OooMoment } from "@/types/ooo-moment";

type Props = {
  projectId: string;
  projectTitle: string;
  forkParentId?: string | null;
  onProjectChanged?: () => void;
};

/**
 * Vault Chronicle = three depths:
 * Sheets (vault) → Seals (sheet) → Moments (this Seal).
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

  const depthParam = searchParams.get("depth");
  const sheetParam = searchParams.get("sheet")?.trim() || "";
  const sealParam = searchParams.get("seal")?.trim() || "";

  const depth: ChronicleDepth =
    depthParam === "moments" && sheetParam && sealParam
      ? "moments"
      : depthParam === "seals" && sheetParam
        ? "seals"
        : sheetParam && !depthParam
          ? "seals"
          : "sheets";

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
  const atTipRef = useRef(true);

  const writeDepthUrl = useCallback(
    (next: { depth: ChronicleDepth; sheet?: string; seal?: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", "chronicle");
      if (next.depth === "sheets") {
        params.delete("depth");
        params.delete("sheet");
        params.delete("seal");
      } else if (next.depth === "seals") {
        params.set("depth", "seals");
        if (next.sheet) params.set("sheet", next.sheet);
        else params.delete("sheet");
        params.delete("seal");
      } else {
        params.set("depth", "moments");
        if (next.sheet) params.set("sheet", next.sheet);
        if (next.seal) params.set("seal", next.seal);
      }
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const loadBase = useCallback(
    async (opts?: { quiet?: boolean; preserveIndex?: boolean }) => {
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
          if (json.branches?.length) setBranches(json.branches);
          setAllFrames(nextFrames);

          const prev = prevCountRef.current;
          const grew = nextFrames.length > prev && prev > 0;
          prevCountRef.current = nextFrames.length;
          if (grew) {
            const tip = nextFrames[nextFrames.length - 1];
            const label = tip?.label || tip?.filename || "new Seal";
            setNewSealNotice(`New Seal · ${label}`);
            atTipRef.current = true;
          }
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
    [projectId, activeBranch],
  );

  useEffect(() => {
    prevCountRef.current = 0;
    setLoading(true);
    void loadBase({ quiet: false });
  }, [loadBase]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadBase({ quiet: true, preserveIndex: true });
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [loadBase]);

  useEffect(() => {
    function onFocus() {
      void loadBase({ quiet: true, preserveIndex: true });
    }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [loadBase]);

  const loadDepth = useCallback(async () => {
    if (depth === "sheets") {
      setDepthFrames([]);
      setSealLabel(null);
      return;
    }

    setDepthLoading(true);
    try {
      if (depth === "seals") {
        if (oooVaultId) {
          const res = await fetch(
            `/api/ooo/seals?vault_id=${encodeURIComponent(oooVaultId)}&sheet_id=${encodeURIComponent(sheetParam)}`,
            { credentials: "include", cache: "no-store" },
          );
          if (res.ok) {
            const json = (await res.json().catch(() => ({}))) as { seals?: EchoSeal[] };
            const seals = Array.isArray(json.seals) ? json.seals : [];
            if (seals.length > 0) {
              const frames = sealsToChronicleFrames({
                projectId,
                seals,
                existingFrames: allFrames,
              });
              setDepthFrames(frames);
              setIndex(Math.max(0, frames.length - 1));
              setSealLabel(null);
              return;
            }
          }
        }
        const fallback = sealFramesForSheet(allFrames, sheetParam);
        setDepthFrames(fallback);
        setIndex(Math.max(0, fallback.length - 1));
        setSealLabel(null);
        return;
      }

      // moments
      if (oooVaultId && sealParam) {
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
            setDepthFrames(frames);
            setIndex(Math.max(0, frames.length - 1));
            setSealLabel(json.seal.name || "Seal");
            return;
          }
        }
      }
      // Fallback: sheet frames around tip
      const fallback = sealFramesForSheet(allFrames, sheetParam);
      setDepthFrames(fallback);
      setIndex(Math.max(0, fallback.length - 1));
      setSealLabel("Moments");
    } finally {
      setDepthLoading(false);
    }
  }, [allFrames, depth, oooVaultId, projectId, sealParam, sheetParam]);

  useEffect(() => {
    void loadDepth();
  }, [loadDepth]);

  const kicker = useMemo(() => {
    if (depth === "sheets") return "Sheets in this vault";
    if (depth === "seals") return `Seals on ${sheetParam || "sheet"}`;
    return `Moments for ${sealLabel || "this Seal"}`;
  }, [depth, sealLabel, sheetParam]);

  const depthHint = useMemo(() => {
    if (depth === "sheets") {
      return "Each card is the last Seal still on that sheet. Open a sheet to time-machine its Seals.";
    }
    if (depth === "seals") {
      return "Scrub Seals on this sheet. Open moments to see the path that led to a Seal.";
    }
    return "Witness stills for moments in this Seal. Tip uses the studio Seal face.";
  }, [depth]);

  function onIndexChange(next: number) {
    setIndex(next);
    atTipRef.current = next >= depthFrames.length - 1;
    if (atTipRef.current) setNewSealNotice(null);
  }

  function openSealFromFrame(frame: PublicChronicleFrame) {
    const tipId = String(frame.oooEventId || "").trim();
    if (!tipId || !sheetParam) return;
    writeDepthUrl({ depth: "moments", sheet: sheetParam, seal: tipId });
  }

  return (
    <div className="esi-vault-chronicle">
      <div className="esi-vault-chronicle__nav">
        <p className="esi-vault-desk__kicker">{kicker}</p>
        <p className="esi-vault-chronicle__ladder" aria-hidden>
          Sheets → Seals → Moments
        </p>
        <nav className="esi-vault-chronicle__crumbs" aria-label="Chronicle depth">
          <button
            type="button"
            className={depth === "sheets" ? "is-active" : undefined}
            onClick={() => writeDepthUrl({ depth: "sheets" })}
          >
            Vault
          </button>
          {sheetParam ? (
            <>
              <span aria-hidden> / </span>
              <button
                type="button"
                className={depth === "seals" ? "is-active" : undefined}
                onClick={() => writeDepthUrl({ depth: "seals", sheet: sheetParam })}
              >
                {sheetParam}
              </button>
            </>
          ) : null}
          {depth === "moments" && sealParam ? (
            <>
              <span aria-hidden> / </span>
              <span className="is-active">{sealLabel || "Seal"}</span>
            </>
          ) : null}
        </nav>
        <p className="esi-vault-chronicle__hint">{depthHint}</p>
      </div>

      {depth === "sheets" ? (
        <VaultSheetChronicleGrid
          sheets={sheets}
          loading={loading}
          onOpenSheet={(sheetKey) => writeDepthUrl({ depth: "seals", sheet: sheetKey })}
        />
      ) : (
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
          emptyTitle={depth === "seals" ? sheetParam : sealLabel || "Seal"}
          emptyCopy={
            depth === "seals"
              ? "No Seals on this sheet yet. Seal in Dood, then Refresh."
              : "No moments in this Seal span yet. Model, pause for stills, then Seal."
          }
          hideEmptyOpenVault
          iconActions
        />
      )}

      {depth === "seals" && depthFrames[index]?.isSealTip ? (
        <div className="esi-vault-chronicle__open-seal">
          <button
            type="button"
            className="esi-vault-desk__btn esi-vault-desk__btn--primary"
            onClick={() => openSealFromFrame(depthFrames[index])}
          >
            Open moments for this Seal
          </button>
        </div>
      ) : null}

      {depth === "seals" && depthFrames.length > 0 && !depthFrames[index]?.isSealTip ? (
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
