"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TimeMachineAskButton } from "@/components/ooo/TimeMachineAskButton";
import { TimeMachineEngineDial } from "@/components/studio/TimeMachineEngineDial";
import { TimeMachineScrubber } from "@/components/studio/TimeMachineScrubber";
import { cadHostDisplayName, cadHostFromActor } from "@/lib/ooo/cad-host";
import { formatRelativeTime } from "@/lib/utils/format";
import type { OooMoment, OooTimelineLane } from "@/types/ooo-moment";

type TimeMachineMomentsDisplayProps = {
  vaultTitle: string;
  vaultId: string;
  oooVaultId: string;
  moments: OooMoment[];
  lanes?: OooTimelineLane[];
  demoMode?: boolean;
};

export function TimeMachineMomentsDisplay({
  vaultTitle,
  vaultId,
  oooVaultId,
  moments,
  lanes = [],
  demoMode = false,
}: TimeMachineMomentsDisplayProps) {
  const filmstripRef = useRef<HTMLDivElement>(null);
  const timelineIds = useMemo(() => {
    const ids = new Set(moments.map((m) => m.timeline_id));
    return Array.from(ids);
  }, [moments]);

  const [activeTimeline, setActiveTimeline] = useState(timelineIds[0] ?? "tl_main");
  const filtered = useMemo(
    () => moments.filter((m) => m.timeline_id === activeTimeline),
    [moments, activeTimeline]
  );
  const [index, setIndex] = useState(Math.max(0, filtered.length - 1));

  useEffect(() => {
    setIndex(Math.max(0, filtered.length - 1));
  }, [activeTimeline, filtered.length]);

  useEffect(() => {
    const strip = filmstripRef.current;
    const active = strip?.querySelector(".esi-tm-machine__frame.is-active");
    if (active instanceof HTMLElement) {
      active.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [index]);

  const moment = filtered[index];
  if (!moment) return null;

  const versionLabel = `v${String(index + 1).padStart(2, "0")}`;
  const totalLabel = `v${String(filtered.length).padStart(2, "0")}`;
  const dialRotation = filtered.length > 1 ? (index / (filtered.length - 1)) * 300 - 150 : -150;
  const label = moment.label ?? moment.command ?? moment.record_id;
  const laneLabel =
    lanes.find((l) => l.timeline_id === activeTimeline)?.label ??
    moment.branch_label ??
    activeTimeline.replace(/^tl_/, "");

  return (
    <div className="esi-tm-machine" aria-label={`Time machine: ${vaultTitle} (live OOO)`}>
      <div className="esi-tm-machine__bezel">
        <div className="esi-tm-machine__bezel-left">
          <span className="esi-tm-machine__bezel-label">Vault</span>
          <span className="esi-tm-machine__bezel-vault">{vaultTitle}</span>
          <span className="esi-tm-machine__bezel-live text-xs text-[var(--esi-text-muted)]">Live · OOO</span>
        </div>
        <TimeMachineEngineDial projectId={vaultId} variant="bezel" />
        <div className="esi-tm-machine__bezel-right">
          <span className="esi-tm-machine__bezel-ver">{versionLabel}</span>
          <span className="esi-tm-machine__bezel-sep">/</span>
          <span className="esi-tm-machine__bezel-total">{totalLabel}</span>
        </div>
      </div>

      {timelineIds.length > 1 ? (
        <div className="esi-tm-lanes flex flex-wrap gap-2 px-4 py-2" role="tablist" aria-label="Branches">
          {timelineIds.map((tid) => {
            const lane = lanes.find((l) => l.timeline_id === tid);
            const name = lane?.label ?? tid.replace(/^tl_/, "main");
            return (
              <button
                key={tid}
                type="button"
                role="tab"
                aria-selected={tid === activeTimeline}
                className={`rounded-full px-3 py-1 text-xs ${tid === activeTimeline ? "bg-[var(--esi-accent)] text-white" : "bg-[var(--esi-surface)]"}`}
                onClick={() => setActiveTimeline(tid)}
              >
                {name}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="esi-tm-machine__dial-wrap">
        <div
          className="esi-tm-machine__dial"
          style={{ transform: `rotate(${dialRotation}deg)` }}
          aria-hidden
        />
        <div className="esi-tm-machine__viewport">
          <div className="esi-tm-machine__project-file">
            <p className="esi-tm-machine__file-kind">
              {(() => {
                const host = cadHostFromActor(moment.actor, moment.command);
                return host === "unknown" ? "Moment" : `${cadHostDisplayName(host)} moment`;
              })()}
            </p>
            <p className="esi-tm-machine__file-name">{label}</p>
            <p className="esi-tm-machine__file-ver">
              {laneLabel} · {formatRelativeTime(moment.recorded_at)}
            </p>
            {moment.actor ? (
              <p className="text-xs text-[var(--esi-text-muted)]">{moment.actor}</p>
            ) : null}
            <p className="mt-2 font-mono text-xs text-[var(--esi-text-muted)]">{moment.record_id}</p>
          </div>
        </div>
      </div>

      <TimeMachineScrubber
        states={filtered.map((m, i) => ({
          id: m.record_id,
          project_id: vaultId,
          created_by: "",
          created_at: m.recorded_at,
          state_type: "commit" as const,
          commit_message: m.label,
          parent_state_id: null,
          current: i === filtered.length - 1,
          source: "api_rhino" as const,
        }))}
        index={index}
        onIndexChange={setIndex}
      />

      <div className="esi-tm-machine__actions">
        <Link href={demoMode ? "/demo/studio" : `/projects/${vaultId}`} className="esi-workspace__cta">
          Open project
        </Link>
        <TimeMachineAskButton projectId={vaultId} />
        <span className="text-xs text-[var(--esi-text-muted)]">Vault {oooVaultId}</span>
      </div>
    </div>
  );
}
