"use client";

import { useEffect, useState } from "react";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { indexChronicleFrameByState } from "@/lib/chronicle/chronicle-share-landing";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { trackShareEvent } from "@/lib/social/share-analytics";

type Props = {
  projectId: string;
  projectTitle?: string;
  /** Shared Chronicle permalink `?state=` (or #state- id). */
  focusStateId?: string | null;
};

/** Public vault time machine same OOO History spindle as studio cockpit. */
export function PublicVaultMachineEmbed({
  projectId,
  projectTitle,
  focusStateId = null,
}: Props) {
  const [frames, setFrames] = useState<PublicChronicleFrame[]>([]);
  const [branches, setBranches] = useState<string[]>(["main"]);
  const [activeBranch, setActiveBranch] = useState("main");
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const qs = activeBranch !== "main" ? `?branch=${encodeURIComponent(activeBranch)}` : "";
        const res = await fetch(`/api/public/projects/${encodeURIComponent(projectId)}/chronicle${qs}`);
        if (!res.ok) return;
        const json = (await res.json()) as { frames?: PublicChronicleFrame[]; branches?: string[] };
        if (cancelled) return;
        if (json.branches?.length) setBranches(json.branches);
        if (json.frames?.length) {
          setFrames(json.frames);
          setIndex(indexChronicleFrameByState(json.frames, focusStateId));
        } else {
          setFrames([]);
          setIndex(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, activeBranch, focusStateId]);

  useEffect(() => {
    trackShareEvent("share.landed", {
      kind: focusStateId ? "chronicle" : "vault",
      id: focusStateId || projectId,
      view: focusStateId ? "chronicle" : "vault",
      has_state: Boolean(focusStateId),
    });
  }, [projectId, focusStateId]);

  return (
    <ChronicleMachineDisplay
      projectId={projectId}
      projectTitle={projectTitle ?? "Vault"}
      frames={frames}
      index={index}
      onIndexChange={setIndex}
      variant="feed"
      loading={loading}
      branches={branches}
      activeBranch={activeBranch}
      onBranchChange={setActiveBranch}
      emptyCopy="Waiting for first History sync. Public viewers see the same timeline once Rhino or web syncs."
      hideEmptyOpenVault
    />
  );
}
