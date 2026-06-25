"use client";

import { useEffect, useState } from "react";
import { ESI_DESK } from "@/lib/copy/brand";

const COMMIT_MSG = "Board export for review";

const CHANGES = [
  { name: "mapping.dwg", dot: "modified" as const },
  { name: "kits/layout.pdf", dot: "modified" as const },
  { name: "board export.png", dot: "added" as const },
];

const VERSIONS = [
  { id: "v22", label: "v22" },
  { id: "v23", label: "v23" },
  { id: "v24", label: "v24", incoming: true },
];

type Beat = "scan" | "focus" | "typing" | "commit" | "sync" | "reveal" | "hold";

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
  const [beat, setBeat] = useState<Beat>("scan");
  const [typed, setTyped] = useState(0);
  const [activeFile, setActiveFile] = useState(0);
  const [showV24, setShowV24] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = setTimeout(() => resolve(), ms);
        timers.push(id);
      });

    async function runLoop() {
      while (!cancelled) {
        setBeat("scan");
        setTyped(0);
        setShowV24(false);
        for (let i = 0; i < CHANGES.length && !cancelled; i++) {
          setActiveFile(i);
          await wait(220);
        }
        await wait(350);

        setBeat("focus");
        setActiveFile(2);
        await wait(450);

        setBeat("typing");
        for (let i = 1; i <= COMMIT_MSG.length && !cancelled; i++) {
          setTyped(i);
          await wait(36);
        }
        await wait(280);

        setBeat("commit");
        await wait(520);

        setBeat("sync");
        await wait(1100);

        setBeat("reveal");
        setShowV24(true);
        await wait(1500);

        setBeat("hold");
        await wait(1200);
      }
    }

    runLoop();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  const message = COMMIT_MSG.slice(0, typed);
  const isCommitting = beat === "commit" || beat === "sync" || beat === "reveal" || beat === "hold";
  const isSyncing = beat === "sync" || beat === "reveal";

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
              {CHANGES.map((file, i) => (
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
