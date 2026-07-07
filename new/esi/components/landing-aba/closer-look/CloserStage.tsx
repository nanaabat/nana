"use client";

import { CloserBranchDiagram } from "@/components/landing-aba/closer-look/CloserBranchDiagram";
import { CloserChronicleScene } from "@/components/landing-aba/closer-look/CloserChronicleScene";
import { CloserHeroCar } from "@/components/landing-aba/closer-look/CloserHeroCar";
import type { CloserCamera, CloserFocus, CloserId, CloserTone } from "@/components/landing-aba/closer-look/closer-look-data";

const VERSIONS = ["v01", "v02", "v03", "v04", "v05", "v06", "v07", "v08", "v09", "v10", "v11", "v12"];

function carVariant(
  active: CloserId,
  tone: CloserTone,
  mode: "hero" | "compare-base" | "compare-full",
): "full" | "door" | "base" | "restore" | "ink" {
  if (active === "capture" && mode === "hero") return "ink";
  if (tone === "ink") return "ink";
  if (mode === "compare-base") return "base";
  if (mode === "compare-full") return "full";
  if (active === "restore") return "restore";
  if (active === "capture") return "full";
  return "door";
}

type Props = {
  active: CloserId;
  camera: CloserCamera;
  focus: CloserFocus;
  tone: CloserTone;
};

export function CloserStage({ active, camera, focus, tone }: Props) {
  const originX = camera.originX ?? 50;
  const originY = camera.originY ?? 48;

  const activeIndex =
    active === "capture"
      ? 3
      : active === "collaborate"
        ? 7
        : active === "branch"
          ? 5
          : active === "merge"
            ? 9
            : active === "compare"
              ? 7
              : active === "restore"
                ? 2
                : 10;

  return (
    <div className="esi-closer-apple__stage" data-focus={focus} data-tone={tone} aria-live="polite">
      <div
        className={`esi-closer-apple__camera${camera.fill ? " esi-closer-apple__camera--fill" : ""}`}
        style={{
          transform: `translate(${camera.x}%, ${camera.y}%) scale(${camera.scale})`,
          transformOrigin: `${originX}% ${originY}%`,
        }}
      >
        <div className="esi-closer-apple__workspace" data-focus={focus} data-tone={tone}>
          <header className="esi-closer-apple__toolbar">
            <div className="esi-closer-apple__traffic" aria-hidden>
              <span />
              <span />
              <span />
            </div>
            <span className="esi-closer-apple__project">
              <span className="esi-closer-apple__project-mono">esi</span>
              <span className="esi-closer-apple__project-sep">·</span>
              project-aurora
            </span>
            <span className="esi-closer-apple__toolbar-pill">
              {active === "collaborate" ? "LIVE · 2 editors" : `SAVED · ${VERSIONS[activeIndex]}`}
            </span>
          </header>

          <div className="esi-closer-apple__viewport">
            {/* Compare — split panes */}
            <div
              className={`esi-closer-apple__layer esi-closer-apple__layer--compare ${active === "compare" ? "is-active" : ""}`}
            >
              <div className="esi-closer-apple__compare-split">
                <div className="esi-closer-apple__compare-half esi-closer-apple__compare-half--before">
                  <span className="esi-closer-apple__pane-label esi-closer-apple__glass-bubble">v05</span>
                  <div className="esi-closer-apple__compare-fit">
                    <CloserHeroCar variant={carVariant(active, tone, "compare-base")} className="esi-closer-apple__car esi-closer-apple__car--compare" />
                  </div>
                </div>
                <div className="esi-closer-apple__pane-divider" aria-hidden />
                <div className="esi-closer-apple__compare-half esi-closer-apple__compare-half--after">
                  <span className="esi-closer-apple__pane-label esi-closer-apple__glass-bubble">v08</span>
                  <div className="esi-closer-apple__compare-fit">
                    <CloserHeroCar variant={carVariant(active, tone, "compare-full")} className="esi-closer-apple__car esi-closer-apple__car--compare" />
                  </div>
                  <div className="esi-closer-apple__diff-markers" aria-hidden>
                    <span className="esi-closer-apple__diff-bubble esi-closer-apple__glass-bubble">roof</span>
                    <span className="esi-closer-apple__diff-bubble esi-closer-apple__glass-bubble">door</span>
                    <span className="esi-closer-apple__diff-bubble esi-closer-apple__glass-bubble">glass</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Branch / merge diagram */}
            <div
              className={`esi-closer-apple__layer esi-closer-apple__layer--diagram ${active === "branch" || active === "merge" ? "is-active" : ""}`}
            >
              <CloserBranchDiagram mode={active === "merge" ? "merge" : "branch"} tone={tone} />
            </div>

            {/* Chronicle time machine */}
            <div
              className={`esi-closer-apple__layer esi-closer-apple__layer--machine ${active === "machine" ? "is-active" : ""}`}
            >
              <CloserChronicleScene tone={tone} />
            </div>

            {/* Main car scene */}
            <div
              className={`esi-closer-apple__layer esi-closer-apple__layer--car ${!["compare", "branch", "merge", "machine"].includes(active) ? "is-active" : ""}`}
            >
              <CloserHeroCar
                variant={carVariant(active, tone, "hero")}
                className="esi-closer-apple__car"
              />

              {active === "collaborate" ? (
                <>
                  <div className="esi-closer-apple__cursor esi-closer-apple__cursor--you" style={{ left: "38%", top: "52%" }}>
                    <span>You</span>
                  </div>
                  <div className="esi-closer-apple__cursor esi-closer-apple__cursor--peer" style={{ left: "62%", top: "38%" }}>
                    <span>Alex</span>
                  </div>
                  <div className="esi-closer-apple__toast">
                    <span className="esi-closer-apple__toast-dot" />
                    Alex added a window
                  </div>
                </>
              ) : null}

              {active === "restore" ? (
                <>
                  <div className="esi-closer-apple__restore-badge">Restored v03</div>
                  <div className="esi-closer-apple__restore-scrub" aria-hidden>
                    <span className="esi-closer-apple__restore-scrub-label">v01</span>
                    <div className="esi-closer-apple__restore-scrub-track">
                      <span className="esi-closer-apple__restore-scrub-fill" />
                      <span className="esi-closer-apple__restore-scrub-thumb" />
                    </div>
                    <span className="esi-closer-apple__restore-scrub-label">v12</span>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          <footer className="esi-closer-apple__timeline">
            <span className="esi-closer-apple__timeline-label">v01</span>
            <div className="esi-closer-apple__timeline-track">
              <div className="esi-closer-apple__timeline-fill" style={{ width: `${((activeIndex + 1) / 12) * 100}%` }} />
              {VERSIONS.map((v, i) => (
                <button
                  key={v}
                  type="button"
                  tabIndex={-1}
                  aria-hidden
                  className={`esi-closer-apple__timeline-dot ${i === activeIndex ? "is-active" : ""} ${i < activeIndex ? "is-past" : ""}`}
                  style={{ left: `${(i / 11) * 100}%` }}
                />
              ))}
              {active === "branch" ? (
                <>
                  <span className="esi-closer-apple__timeline-branch esi-closer-apple__timeline-branch--a" />
                  <span className="esi-closer-apple__timeline-branch esi-closer-apple__timeline-branch--b" />
                </>
              ) : null}
            </div>
            <span className="esi-closer-apple__timeline-label">v12</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
