"use client";

import { useState } from "react";
import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";
import {
  DESK_CHANGES,
  useDeskShowcaseBeat,
} from "@/components/desktop/useDeskShowcaseBeat";
import { ESI_DESK } from "@/lib/copy/brand";

const COMPARE_OPTIONS = [
  { id: "v22", label: "v22 · earlier save" },
  { id: "folder", label: "Folder only — no Chronicle" },
] as const;

type CompareId = (typeof COMPARE_OPTIONS)[number]["id"];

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

export function DesktopCompareBento() {
  const [compareTo, setCompareTo] = useState<CompareId>("v22");
  const { beat, activeFile, showV24, message, isCommitting, isSyncing } = useDeskShowcaseBeat();

  return (
    <div className="esi-desk-bento">
      <div className="esi-desk-bento__shell">
        <header className="esi-desk-bento__header">
          <div className="esi-desk-bento__intro">
            <h2 className="esi-desk-bento__title">Time travel. Now.</h2>
            <p className="esi-desk-bento__lede">
              Don&apos;t lose versions. Each world deserves memory.
            </p>
          </div>

          <div className="esi-desk-bento__picker">
            <label className="esi-desk-bento__picker-label" htmlFor="esi-desk-compare">
              Select a save to compare to now:
            </label>
            <div className="esi-desk-bento__select-wrap">
              <select
                id="esi-desk-compare"
                className="esi-desk-bento__select"
                value={compareTo}
                onChange={(e) => setCompareTo(e.target.value as CompareId)}
              >
                {COMPARE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        <div className="esi-desk-bento__grid" data-beat={beat}>
          <article className="esi-desk-bento__tile">
            <p className="esi-desk-bento__tile-cap">Chronicle on the web — pair a folder once</p>
            <div className="esi-desk-bento__tile-fill">
              <div className="esi-desk-bento__app esi-desk-bento__app--chronicle">
                <div className="esi-desk-show__window esi-desk-show__window--chronicle">
                  <WindowChrome title="Chronicle — esi.design" />
                  <div className="esi-desk-show__body esi-desk-show__body--chronicle">
                    <p className="esi-desk-show__vault">PLIMPTON 2026</p>
                    <div className="esi-desk-show__versions">
                      {[
                        { id: "v22", label: "v22" },
                        { id: "v23", label: "v23" },
                        { id: "v24", label: "v24", incoming: true },
                      ].map((v) => {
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
              </div>
            </div>
          </article>

          <article className="esi-desk-bento__tile esi-desk-bento__tile--stat">
            <p className="esi-desk-bento__tile-kicker">Updates in</p>
            <p className="esi-desk-bento__tile-stat">
              <strong>4s</strong>
            </p>
            <p className="esi-desk-bento__tile-foot">after commit from disk</p>
            <div className={`esi-desk-bento__sync-stage${isSyncing ? " is-active" : ""}`} aria-hidden>
              <span className="esi-desk-bento__sync-bar" />
              <p className="esi-desk-bento__sync-label">
                {isSyncing ? "Syncing to web…" : "Commit received"}
              </p>
            </div>
          </article>

          <article className="esi-desk-bento__tile">
            <p className="esi-desk-bento__tile-cap">Commit from {ESI_DESK} — changes stay on disk</p>
            <div className="esi-desk-bento__tile-fill">
              <div className="esi-desk-bento__app esi-desk-bento__app--desk">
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
            </div>
          </article>

          <article className="esi-desk-bento__tile esi-desk-bento__tile--stat">
            <p className="esi-desk-bento__tile-kicker">Scrub</p>
            <p className="esi-desk-bento__tile-stat">
              <strong>40</strong> versions
            </p>
            <p className="esi-desk-bento__tile-foot">on the same Chronicle line</p>
            <div className="esi-desk-bento__scrub-stage" aria-hidden>
              <div className="esi-desk-bento__scrub-rail">
                <span className="esi-desk-bento__scrub-fill" />
                <span className="esi-desk-bento__scrub-head" />
              </div>
              <div className="esi-desk-bento__scrub-tags">
                <span>v40</span>
                <span className="is-mid">···</span>
                <span className="is-on">v80</span>
              </div>
            </div>
          </article>

          <article className="esi-desk-bento__tile">
            <p className="esi-desk-bento__tile-cap">Same account — disk meets web</p>
            <div className="esi-desk-bento__tile-fill">
              <div className={`esi-desk-bento__pair-stage${isSyncing || showV24 ? " is-live" : ""}`}>
                <div className="esi-desk-bento__pair-window esi-desk-bento__pair-window--disk">
                  <WindowChrome title={ESI_DESK} meta="Disk" />
                  <p className="esi-desk-bento__pair-file">board export.png</p>
                </div>
                <div className="esi-desk-bento__pair-beam" />
                <div className="esi-desk-bento__pair-window esi-desk-bento__pair-window--web">
                  <WindowChrome title="Chronicle" />
                  <p className="esi-desk-bento__pair-live">v24 · live</p>
                </div>
              </div>
            </div>
          </article>

          <article className="esi-desk-bento__tile">
            <p className="esi-desk-bento__tile-cap">Every commit lands on your web timeline</p>
            <div className="esi-desk-bento__tile-fill">
              <div className="esi-desk-bento__film-stage">
                <div className="esi-desk-bento__film-strip">
                  {["v21", "v22", "v23", "v24"].map((v) => (
                    <div
                      key={v}
                      className={`esi-desk-bento__film-frame${v === "v24" && showV24 ? " is-live" : ""}${v === "v24" && !showV24 ? " is-pending" : ""}`}
                    >
                      <span />
                      <em>{v}</em>
                    </div>
                  ))}
                </div>
                <p className={`esi-desk-bento__film-status${showV24 ? " is-live" : ""}`}>
                  {showV24 ? "Live on web" : "Waiting for sync"}
                </p>
              </div>
            </div>
          </article>
        </div>

        <footer className="esi-desk-bento__footer">
          <p className="esi-desk-bento__footer-brand">Your time machine</p>
          <p className="esi-desk-bento__footer-copy">
            Pair once on disk. Every save remembered — on the web Chronicle and in {ESI_DESK}.
          </p>
          <DesktopDownloadExperience variant="compact" />
        </footer>
      </div>
    </div>
  );
}
