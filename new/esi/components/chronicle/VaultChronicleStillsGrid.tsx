"use client";

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { chronicleFrameThumbSrc } from "@/lib/chronicle/chronicle-frame-previews";
import { formatRelativeTime } from "@/lib/utils/format";

type Props = {
  frames: PublicChronicleFrame[];
  loading?: boolean;
  activeStateId?: string | null;
  onSelect: (index: number) => void;
  onOpen?: (index: number) => void;
  emptyTitle?: string;
  emptyCopy?: string;
};

/** Browse all Dood-synced viewport stills in Chronicle. */
export function VaultChronicleStillsGrid({
  frames,
  loading,
  activeStateId,
  onSelect,
  onOpen,
  emptyTitle = "No stills yet",
  emptyCopy = "Pause after a command (or Seal) in Dood so the witness still can sync, then Refresh.",
}: Props) {
  if (loading && frames.length === 0) {
    return <p className="esi-vault-chronicle__hint">Loading stills…</p>;
  }

  if (frames.length === 0) {
    return (
      <div className="esi-vault-chronicle__empty">
        <p className="esi-vault-desk__empty-title">{emptyTitle}</p>
        <p className="esi-vault-desk__hint">{emptyCopy}</p>
      </div>
    );
  }

  return (
    <ul className="esi-vault-chronicle-stills" aria-label="Chronicle stills">
      {frames.map((frame, i) => {
        const src = chronicleFrameThumbSrc(frame) || frame.previewUrl;
        const active = activeStateId
          ? frame.stateId === activeStateId
          : false;
        return (
          <li key={frame.oooEventId ?? frame.stateId}>
            <button
              type="button"
              className={`esi-vault-chronicle-still${active ? " is-active" : ""}`}
              onClick={() => onSelect(i)}
              onDoubleClick={() => onOpen?.(i)}
              title={frame.label}
            >
              <span className="esi-vault-chronicle-still__cover">
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" />
                ) : (
                  <span className="esi-vault-chronicle-still__placeholder">Still</span>
                )}
                {frame.isSealTip ? (
                  <span className="esi-vault-chronicle-still__badge">Seal</span>
                ) : null}
              </span>
              <span className="esi-vault-chronicle-still__meta">
                <span className="esi-vault-chronicle-still__name">{frame.label}</span>
                <span className="esi-vault-chronicle-still__time">
                  {formatRelativeTime(frame.createdAt)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
