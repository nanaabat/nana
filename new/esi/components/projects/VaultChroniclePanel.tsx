"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { ProjectMemoryPanel } from "@/components/projects/ProjectMemoryPanel";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

type Props = {
  projectId: string;
  projectTitle: string;
  forkParentId?: string | null;
  onProjectChanged?: () => void;
};

/**
 * Vault Chronicle tab = same Time Machine as Studio / public embed.
 * Auto-refreshes on an interval; snaps to latest when a new Seal tip appears.
 * Download + Refresh sit on the machine readout.
 */
export function VaultChroniclePanel({
  projectId,
  projectTitle,
  forkParentId = null,
  onProjectChanged,
}: Props) {
  const [frames, setFrames] = useState<PublicChronicleFrame[]>([]);
  const [branches, setBranches] = useState<string[]>(["main"]);
  const [activeBranch, setActiveBranch] = useState("main");
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [newSealNotice, setNewSealNotice] = useState<string | null>(null);
  const [showMemory, setShowMemory] = useState(false);
  const prevCountRef = useRef(0);
  const atTipRef = useRef(true);

  const load = useCallback(
    async (opts?: { quiet?: boolean; preserveIndex?: boolean }) => {
      const quiet = Boolean(opts?.quiet);
      if (!quiet) setRefreshing(true);
      try {
        const qs =
          activeBranch !== "main" ? `?branch=${encodeURIComponent(activeBranch)}` : "";
        const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/chronicle${qs}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json().catch(() => ({}))) as {
          frames?: PublicChronicleFrame[];
          branches?: string[];
        };
        const nextFrames = Array.isArray(json.frames) ? json.frames : [];
        if (json.branches?.length) setBranches(json.branches);
        setFrames(nextFrames);

        const prev = prevCountRef.current;
        const grew = nextFrames.length > prev && prev > 0;
        prevCountRef.current = nextFrames.length;

        if (grew) {
          const tip = nextFrames[nextFrames.length - 1];
          const label = tip?.label || tip?.filename || "new Seal";
          setNewSealNotice(`New Seal · ${label}`);
          setIndex(Math.max(0, nextFrames.length - 1));
          atTipRef.current = true;
        } else if (!opts?.preserveIndex || atTipRef.current) {
          if (nextFrames.length > 0) setIndex(nextFrames.length - 1);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [projectId, activeBranch]
  );

  useEffect(() => {
    prevCountRef.current = 0;
    setLoading(true);
    void load({ quiet: false });
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void load({ quiet: true, preserveIndex: true });
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    function onFocus() {
      void load({ quiet: true, preserveIndex: true });
    }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [load]);

  function onIndexChange(next: number) {
    setIndex(next);
    atTipRef.current = next >= frames.length - 1;
    if (atTipRef.current) setNewSealNotice(null);
  }

  return (
    <div className="esi-vault-chronicle">
      <ChronicleMachineDisplay
        projectId={projectId}
        projectTitle={projectTitle}
        frames={frames}
        index={index}
        onIndexChange={onIndexChange}
        variant="studio"
        loading={loading}
        branches={branches}
        activeBranch={activeBranch}
        onBranchChange={(b) => {
          setActiveBranch(b);
          prevCountRef.current = 0;
        }}
        forkParentId={forkParentId}
        onRefresh={() => void load({ quiet: false })}
        refreshing={refreshing}
        newSealNotice={newSealNotice}
        emptyTitle={projectTitle}
        emptyCopy="Waiting for first History sync. In Rhino, OooConnect and Seal with a short Seal note. Scrub stills appear here; Refresh after a new Seal. Looking Diff compares two tips without Land."
        hideEmptyOpenVault
        iconActions
      />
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
