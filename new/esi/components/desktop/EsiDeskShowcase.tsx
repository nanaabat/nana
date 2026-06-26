"use client";

import { ESI_DESK } from "@/lib/copy/brand";
import {
  DESK_CHANGES,
  useDeskShowcaseBeat,
} from "@/components/desktop/useDeskShowcaseBeat";

function WindowChrome({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="esi-desk-show__chrome">
      <div className="esi-desk-show__traffic" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <span className="esi-desk-show__title">{title}</span>
      {meta ? <span className="esi-desk-show__meta">{meta}</span> : null}
    </div>
  );
}

export function EsiDeskShowcase() {
  const { beat, activeFile, showV24, message, isCommitting, isSyncing } = useDeskShowcaseBeat();

  const VERSIONS = [
    { id: "v22", label: "v22" },
    { id: "v23", label: "v23" },
    { id: "v24", label: "v24", incoming: true },
  ];

  return (
    <div className="esi-desk-show" data-beat={beat} aria-hidden>
      <div className="esi-desk-show__grain" />
      <div className="esi-desk-show__vignette" />

      <div className="esi-desk-show__window esi-desk-show__window--chronicle">
        <WindowChrome title="Chronicle — esi.design" />
        <div className="esi-desk-show__body esi-desk-show__body--chronicle">
          <p className="esi-desk-show__vault">PLIMPTON 2026</p>
          <div className="esi-desk-show__versions">
            {VERSIONS.map((v) => {
              const visible = !v.incoming || showV24;
              return (
                <div
                  key={v.id}
                  className={`esi-desk-show__version${v.incoming ? " is-incoming" : ""}${visible ? " is-visible" : ""}${showV24 && v.incoming ? " is-new" : ""}`}
                >
                  <span className="esi-desk-show__version-thumb" />
                  <span className="esi-desk-show__version-label">{v.label}</span>
                </div>
              );
            })}
          </div>
          <div className={`esi-desk-show__sync-pulse${isSyncing ? " is-active" : ""}`} />
          <p className={`esi-desk-show__live${showV24 ? " is-live" : ""}`}>Live on web</p>
        </div>
      </div>

      <div className="esi-desk-show__window esi-desk-show__window--desk">
        <WindowChrome title={ESI_DESK} meta="Paired · disk" />
        <div className="esi-desk-show__body esi-desk-show__body--desk">
          <div className="esi-desk-show__pane">
            <p className="esi-desk-show__pane-label">Changes</p>
            <ul className="esi-desk-show__files">
              {DESK_CHANGES.map((file, i) => (
                <li
                  key={file.name}
                  className={`esi-desk-show__file${i === activeFile ? " is-active" : ""}`}
                >
                  <span className={`esi-desk-show__dot esi-desk-show__dot--${file.dot}`} />
                  <span>{file.name}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="esi-desk-show__pane">
            <p className="esi-desk-show__pane-label">Commit message</p>
            <div className="esi-desk-show__composer">
              <p className="esi-desk-show__composer-text">
                {message}
                {beat === "typing" ? <span className="esi-desk-show__caret" /> : null}
              </p>
            </div>
            <button
              type="button"
              tabIndex={-1}
              className={`esi-desk-show__commit${beat === "commit" ? " is-pressed" : ""}${isCommitting ? " is-busy" : ""}`}
            >
              {isSyncing ? (
                <>
                  <span className="esi-desk-show__spinner" />
                  Syncing to web…
                </>
              ) : (
                "Commit & sync"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
