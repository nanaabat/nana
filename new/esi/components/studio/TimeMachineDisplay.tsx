"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { TimeMachineAskButton } from "@/components/ooo/TimeMachineAskButton";
import { TimeMachineEngineDial } from "@/components/studio/TimeMachineEngineDial";
import { TimeMachineScrubber } from "@/components/studio/TimeMachineScrubber";
import { formatRelativeTime } from "@/lib/utils/format";
import { designFileKind } from "@/lib/utils/file-kind";
import { getInlinePreviewFile, getStateTitle } from "@/lib/utils/state-display";
import type { StateWithFile } from "@/types/state";

type TimeMachineDisplayProps = {
  vaultTitle: string;
  vaultId: string;
  states: StateWithFile[];
  index: number;
  onIndexChange: (index: number) => void;
  demoMode?: boolean;
};

function ViewportContent({ state, versionLabel }: { state: StateWithFile; versionLabel: string }) {
  const preview = getInlinePreviewFile(state);
  const filename = state.original_filename ?? preview?.original_filename;
  const { ext, label } = designFileKind(filename);
  const title = getStateTitle(state);

  if (preview?.signed_url && preview.mime_type.startsWith("image/")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={state.id}
        src={preview.signed_url}
        alt={title}
        className="esi-tm-machine__project-img"
      />
    );
  }

  if (preview?.signed_url && preview.mime_type === "application/pdf") {
    return (
      <iframe
        key={state.id}
        src={preview.signed_url}
        title={title}
        className="esi-tm-machine__project-pdf"
      />
    );
  }

  return (
    <div key={state.id} className="esi-tm-machine__project-file">
      <p className="esi-tm-machine__file-ext">.{ext}</p>
      <p className="esi-tm-machine__file-kind">{label}</p>
      <p className="esi-tm-machine__file-name">{filename ?? title}</p>
      <p className="esi-tm-machine__file-ver">{versionLabel}</p>
    </div>
  );
}

export function TimeMachineDisplay({
  vaultTitle,
  vaultId,
  states,
  index,
  onIndexChange,
  demoMode = false,
}: TimeMachineDisplayProps) {
  const filmstripRef = useRef<HTMLDivElement>(null);
  const state = states[index];

  useEffect(() => {
    const strip = filmstripRef.current;
    const active = strip?.querySelector(".esi-tm-machine__frame.is-active");
    if (active instanceof HTMLElement) {
      active.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [index]);

  if (!state) return null;

  const versionLabel = `v${String(index + 1).padStart(2, "0")}`;
  const totalLabel = `v${String(states.length).padStart(2, "0")}`;
  const dialRotation = states.length > 1 ? (index / (states.length - 1)) * 300 - 150 : -150;
  const title = getStateTitle(state);
  const momentHref = demoMode ? "#demo-moment" : `/projects/${vaultId}#state-${state.id}`;
  const chronicleHref = demoMode ? "/demo/studio" : `/projects/${vaultId}#chronicle`;

  return (
    <div className="esi-tm-machine" aria-label={`Time machine showing ${vaultTitle}`}>
      <div className="esi-tm-machine__bezel">
        <div className="esi-tm-machine__bezel-left">
          <span className="esi-tm-machine__bezel-label">Vault</span>
          <span className="esi-tm-machine__bezel-vault">{vaultTitle}</span>
        </div>
        <TimeMachineEngineDial projectId={vaultId} variant="bezel" />
        <div className="esi-tm-machine__bezel-right">
          <span className="esi-tm-machine__bezel-ver">{versionLabel}</span>
          <span className="esi-tm-machine__bezel-sep">/</span>
          <span className="esi-tm-machine__bezel-total">{totalLabel}</span>
          {state.current ? <span className="esi-tm-machine__bezel-now">NOW</span> : null}
        </div>
      </div>

      <div className="esi-tm-machine__body">
        <div className="esi-tm-machine__ring" aria-hidden>
          <svg viewBox="0 0 200 200" className="esi-tm-machine__ring-svg">
            <circle cx="100" cy="100" r="96" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            <circle
              cx="100"
              cy="100"
              r="88"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="1"
              strokeDasharray="2 6"
              className="esi-tm-machine__ring-spin"
            />
            <g style={{ transform: `rotate(${dialRotation}deg)`, transformOrigin: "100px 100px" }}>
              <line x1="100" y1="100" x2="100" y2="18" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="100" cy="18" r="3" fill="#ffffff" />
            </g>
          </svg>
        </div>

        <div className="esi-tm-machine__viewport">
          <span className="esi-tm-machine__corner esi-tm-machine__corner--tl" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--tr" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--bl" aria-hidden />
          <span className="esi-tm-machine__corner esi-tm-machine__corner--br" aria-hidden />

          <div className="esi-tm-machine__screen">
            <ViewportContent state={state} versionLabel={versionLabel} />
          </div>

          <div className="esi-tm-machine__screen-meta">
            <p className="esi-tm-machine__moment-title">{title}</p>
            <p className="esi-tm-machine__moment-time">{formatRelativeTime(state.created_at)}</p>
          </div>
        </div>
      </div>

      <div ref={filmstripRef} className="esi-tm-machine__filmstrip" role="list" aria-label="Moments on this vault">
        {states.map((s, i) => {
          const thumb = getInlinePreviewFile(s);
          const isActive = i === index;
          const ver = `v${String(i + 1).padStart(2, "0")}`;
          return (
            <button
              key={s.id}
              type="button"
              role="listitem"
              className={`esi-tm-machine__frame${isActive ? " is-active" : ""}${s.current ? " is-current" : ""}`}
              onClick={() => onIndexChange(i)}
              title={getStateTitle(s)}
            >
              <span className="esi-tm-machine__frame-ver">{ver}</span>
              {thumb?.signed_url && thumb.mime_type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb.signed_url} alt="" className="esi-tm-machine__frame-img" />
              ) : (
                <span className="esi-tm-machine__frame-fallback">
                  {designFileKind(s.original_filename).ext}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="esi-tm-machine__controls">
        <TimeMachineScrubber states={states} index={index} onIndexChange={onIndexChange} />
      </div>

      <div className="esi-tm-machine__readout">
        <p className="esi-tm-machine__readout-copy">
          {state.current
            ? "This is your project now — the live moment on the vault timeline."
            : "Scrub to see how the project looked at this moment. Restore when you're ready."}
        </p>
        <div className="esi-tm-machine__readout-actions">
          <Link href={momentHref} className="esi-workspace__cta esi-workspace__cta--primary">
            {demoMode ? "Preview moment" : "Open moment"}
          </Link>
          {!state.current && !demoMode ? (
            <Link href={momentHref} className="esi-workspace__cta">
              Restore
            </Link>
          ) : null}
          <Link href={chronicleHref} className="esi-workspace__cta">
            {demoMode ? "All vaults" : "Full Chronicle"}
          </Link>
          <TimeMachineAskButton projectId={vaultId} />
        </div>
      </div>
    </div>
  );
}
