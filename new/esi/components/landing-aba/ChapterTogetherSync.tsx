"use client";

import type { CSSProperties } from "react";
import { MergeCarSvg, type MergeCarFeature } from "@/components/landing-aba/LandingMergeCarGraphic";
import { clamp01 } from "@/lib/motion/anime-ease";

type Props = {
  progress: number;
};

const BRIDGE_LINES = [
  "One shared file",
  "Alex adds a window",
  "It lands on your screen",
  "Two minds. One model.",
] as const;

function paneFeature(hasWindow: boolean): MergeCarFeature {
  return hasWindow ? "both" : "door";
}

function SyncPane({
  who,
  initial,
  feature,
  waiting,
  receiving,
}: {
  who: "You" | "Alex";
  initial: string;
  feature: MergeCarFeature;
  waiting?: boolean;
  receiving?: boolean;
}) {
  return (
    <div
      className={`esi-together-sync__pane${waiting ? " is-waiting" : ""}${receiving ? " is-receiving" : ""}`}
    >
      <div className="esi-together-sync__pane-head">
        <span className="esi-together-sync__avatar">{initial}</span>
        <span className="esi-together-sync__who">{who}</span>
        {waiting ? <span className="esi-together-sync__state">waiting</span> : null}
        {receiving ? <span className="esi-together-sync__state">updating</span> : null}
      </div>
      <div className="esi-together-sync__pane-view">
        <MergeCarSvg feature={feature} palette="ink" readable className="esi-together-sync__car" />
      </div>
    </div>
  );
}

/** Two screens, one file: Alex edits, your view catches up. */
export function ChapterTogetherSync({ progress }: Props) {
  const p = clamp01(progress);

  const alexHasWindow = p > 0.18;
  const youHasWindow = p > 0.5;
  const syncTravel = clamp01((p - 0.42) / 0.22);
  const syncDone = p > 0.68;

  const bridgeIndex = p < 0.18 ? 0 : p < 0.48 ? 1 : p < 0.68 ? 2 : 3;
  const bridgeLine = BRIDGE_LINES[bridgeIndex]!;

  const youWaiting = p >= 0.18 && p < 0.5;
  const youReceiving = p >= 0.48 && p < 0.72;
  const showPacket = p >= 0.42 && p < 0.66;

  return (
    <div className="esi-together-sync" style={{ "--sync-travel": syncTravel } as CSSProperties} aria-hidden>
      <header className="esi-together-sync__file">
        <span className="esi-together-sync__file-name">project.cad</span>
        <span className={`esi-together-sync__live${syncDone || youReceiving ? " is-on" : ""}`}>Live</span>
      </header>

      <div className="esi-together-sync__stage">
        <SyncPane
          who="You"
          initial="Y"
          feature={paneFeature(youHasWindow)}
          waiting={youWaiting}
          receiving={youReceiving}
        />
        <SyncPane who="Alex" initial="A" feature={paneFeature(alexHasWindow)} />
      </div>

      <div className="esi-together-sync__sync-rail" aria-hidden>
        <span className="esi-together-sync__sync-label esi-together-sync__sync-label--you">You</span>
        <div className="esi-together-sync__sync-track">
          {showPacket ? (
            <span
              className="esi-together-sync__sync-packet"
              style={{ left: `${(1 - syncTravel) * 100}%` }}
            />
          ) : null}
          {syncDone ? <span className="esi-together-sync__sync-equals">=</span> : null}
        </div>
        <span className="esi-together-sync__sync-label esi-together-sync__sync-label--alex">Alex</span>
      </div>

      <p className="esi-together-sync__caption" key={bridgeIndex}>
        {bridgeLine}
      </p>

      <div className="esi-together-sync__legend">
        <span>You · door</span>
        <span className={alexHasWindow ? "is-new" : ""}>Alex · window</span>
        {youHasWindow ? <span className="is-synced">Both see the same model</span> : null}
      </div>
    </div>
  );
}
