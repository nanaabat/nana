"use client";

import { useEffect, useMemo, useState } from "react";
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
  const [mode, setMode] = useState<"moments" | "seals">("moments");
  const [error, setError] = useState<string | null>(null);
  const visibleFrames = useMemo(() => mode === "seals" ? frames.filter(f => f.isSealTip === true) : frames, [frames, mode]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const qs = activeBranch !== "main" ? `?branch=${encodeURIComponent(activeBranch)}` : "";
        const res = await fetch(`/api/public/projects/${encodeURIComponent(projectId)}/chronicle${qs}`);
        if (!res.ok) throw new Error("Could not load this vault’s moments.");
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
      } catch (e) {
        if (!cancelled) {
          setFrames([]);
          setError(e instanceof Error ? e.message : "Could not load moments.");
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
    <section aria-label="Vault moments">
      <div role="group" aria-label="Timeline filter" style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {(["moments", "seals"] as const).map(value => <button type="button" key={value} aria-pressed={mode === value} className="esi-public-vault__btn" onClick={() => { setMode(value); setIndex(0); }}>{value === "moments" ? "Moments · " + frames.length : "Seals · " + frames.filter(f => f.isSealTip).length}</button>)}
      </div>
      {error ? <p role="alert">{error}</p> : null}
    <ChronicleMachineDisplay
      projectId={projectId}
      projectTitle={projectTitle ?? "Vault"}
      frames={visibleFrames}
      index={index}
      onIndexChange={setIndex}
      variant="feed"
      loading={loading}
      branches={branches}
      activeBranch={activeBranch}
      onBranchChange={setActiveBranch}
      emptyCopy={mode === "seals" ? "No Seals yet. Captured moments are available in Moments." : "No captured moments yet."}
      hideEmptyOpenVault
    />
      {!loading && visibleFrames.length > 0 ? (
        <div aria-label={mode === "moments" ? "All moments, including Seals" : "Sealed moments"} tabIndex={0} style={{ maxHeight: "80svh", overflowY: "auto", scrollSnapType: "y proximity", marginTop: 24, borderRadius: 20 }}>
          {visibleFrames.map((frame, i) => (
            <article key={frame.oooEventId || frame.stateId} style={{ scrollSnapAlign: "start", padding: "12px 0 28px" }}>
              {frame.previewUrl ? frame.previewKind === "video" ? (
                <video src={frame.previewUrl} controls playsInline preload="metadata" style={{ width: "100%", maxHeight: "64svh", objectFit: "contain", borderRadius: 16 }} />
              ) : (
                <img src={frame.previewUrl} alt={frame.label} loading="lazy" style={{ width: "100%", maxHeight: "64svh", objectFit: "contain", borderRadius: 16 }} />
              ) : <p style={{ padding: "48px 16px" }}>No capture available for this moment.</p>}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: 12 }}>
                <div><strong>{frame.label}</strong><p>{frame.isSealTip ? "Seal" : "Moment"} · <time dateTime={frame.createdAt}>{new Date(frame.createdAt).toLocaleString()}</time></p></div>
                <button type="button" className="esi-public-vault__btn" onClick={() => setIndex(i)} aria-pressed={index === i}>Select moment</button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
