"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { ZipInboxPanel } from "@/components/projects/ZipInboxPanel";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";

type Props = {
  projectId: string;
  projectTitle: string;
  forkParentId?: string | null;
  /** Prefer scrubbing to this state after fork / deep link. */
  focusStateId?: string | null;
  isFork?: boolean;
  onFrameCountChange?: (count: number) => void;
};

/**
 * Single-vault Time Machine on the project page: scrub, download tip, Open in CAD,
 * Fork/Zip. Same chronicle API as Studio.
 */
export function VaultChronicleMachine({
  projectId,
  projectTitle,
  forkParentId = null,
  focusStateId = null,
  isFork = false,
  onFrameCountChange,
}: Props) {
  const [frames, setFrames] = useState<PublicChronicleFrame[]>([]);
  const [branches, setBranches] = useState<string[]>(["main"]);
  const [activeBranch, setActiveBranch] = useState("main");
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (branch: string) => {
      setLoading(true);
      try {
        const qs =
          branch && branch !== "main" ? `?branch=${encodeURIComponent(branch)}` : "";
        const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/chronicle${qs}`, {
          credentials: "include",
          cache: "no-store",
        });
        const json = (await res.json().catch(() => ({}))) as {
          frames?: PublicChronicleFrame[];
          branches?: string[];
          error?: string;
        };
        if (!res.ok) {
          setError(json.error || "Could not load Chronicle");
          setFrames([]);
          onFrameCountChange?.(0);
          return;
        }
        const nextFrames = json.frames ?? [];
        setError(null);
        setFrames(nextFrames);
        setBranches(json.branches?.length ? json.branches : ["main"]);
        onFrameCountChange?.(nextFrames.length);

        let nextIndex = Math.max(0, nextFrames.length - 1);
        const tip = focusStateId?.trim();
        if (tip && nextFrames.length > 0) {
          const tipIdx = nextFrames.findIndex((f) => f.stateId === tip);
          if (tipIdx >= 0) nextIndex = tipIdx;
        }
        setIndex(nextIndex);
      } catch {
        setError("Could not load Chronicle");
        setFrames([]);
        onFrameCountChange?.(0);
      } finally {
        setLoading(false);
      }
    },
    [projectId, focusStateId, onFrameCountChange],
  );

  useEffect(() => {
    void load(activeBranch);
  }, [load, activeBranch]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void load(activeBranch);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [load, activeBranch]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void load(activeBranch);
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [load, activeBranch]);

  const emptyTitle = isFork ? "Fork ready for Chronicle" : GOS_VAULT_COPY.emptyTitle;
  const emptyCopy = isFork
    ? "Parent credit is on this vault. Scrub appears after the first Seal (Desktop/Echo) or a web seed below. Download tip CAD when the parent tip was copied."
    : "Bind this vault in Desktop or Echo, then Seal a sheet. Web seed below is optional. Scrub unlocks once Chronicle has a moment.";

  return (
    <section
      id="chronicle-machine"
      className="mt-6 scroll-mt-6"
      aria-labelledby="vault-chronicle-heading"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="vault-chronicle-heading" className="text-lg font-semibold text-[var(--esi-text)]">
            Chronicle
          </h2>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Scrub process, download exact tip, Open in CAD when Desk/Echo can open the sheet.
          </p>
        </div>
        <Link
          href={`/studio?vault=${encodeURIComponent(projectId)}`}
          className="inline-flex items-center rounded-lg border border-[var(--esi-border-subtle)] px-3 py-1.5 text-sm text-[var(--esi-text)] hover:bg-[var(--esi-surface-elevated)]"
        >
          Open in Studio
        </Link>
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-[var(--esi-error)] bg-[var(--esi-surface-elevated)] px-4 py-3 text-sm text-[var(--esi-text)]">
          {error}
        </div>
      ) : null}

      <ZipInboxPanel projectId={projectId} />

      <ChronicleMachineDisplay
        projectId={projectId}
        projectTitle={projectTitle}
        frames={frames}
        index={index}
        onIndexChange={setIndex}
        variant="studio"
        loading={loading}
        emptyTitle={emptyTitle}
        emptyCopy={emptyCopy}
        branches={branches}
        activeBranch={activeBranch}
        onBranchChange={setActiveBranch}
        forkParentId={forkParentId}
        hideEmptyOpenVault
      />
    </section>
  );
}
