"use client";

import { useLayoutEffect, useRef, useState, type Ref } from "react";
import { ScrollNoteSheet, type NoteSheet } from "@/components/landing-aba/ScrollNoteSheet";
import {
  OOO_REVEAL,
  OOO_TRACES,
  oooClamp,
  oooEase,
  oooLerp,
  oooPhase,
  oooPoseAt,
  oooRamp,
} from "@/lib/landing/ooo-reveal";

const OOO_SHEET: NoteSheet = {
  headline: ["OOO.", "Memory for physical creation."],
  hero: { kind: "video", caption: "Underneath Doud, every moment of the work is kept." },
  tiles: [
    { caption: "The first line" },
    { caption: "Every change" },
    { caption: "Every Seal" },
    { caption: "Every branch" },
    { caption: "Every tool" },
    { caption: "Land any moment" },
    { caption: "Years later" },
    { caption: "Still exact" },
  ],
  pair: [{ caption: "What you made" }, { caption: "How it became" }],
};

/** Where the traces resolve, as a fraction of the stage height. */
const TRACE_LINE_Y = 0.86;

/**
 * The layer under Doud. Sticky, scroll-driven: OOO alone, then its meaning,
 * while the mark keeps outlines of the poses it held. The traces flatten into
 * one line before the Chronicle takes over.
 */
export function LandingOooReveal() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const traceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lineRef = useRef<HTMLSpanElement>(null);
  const learnRef = useRef<HTMLButtonElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    const stage = stageRef.current;
    const slot = slotRef.current;
    const mark = markRef.current;
    const line = lineRef.current;
    if (!section || !track || !stage || !slot || !mark || !line) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let centerDy = 0;
    let lineDy = 0;
    let finalScale = 0.6;

    const measure = () => {
      const stageH = stage.clientHeight;
      const slotCenter = slot.offsetTop + slot.offsetHeight / 2;
      centerDy = stageH / 2 - slotCenter;
      lineDy = stageH * TRACE_LINE_Y - slotCenter;
      finalScale = parseFloat(getComputedStyle(section).getPropertyValue("--ooo-final")) || 0.6;
    };

    const render = () => {
      frame = 0;
      const reduce = media.matches;
      const viewH = window.innerHeight;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - viewH);
      const { q, r } = oooPhase(-rect.top / scrollable);
      const enter = oooEase(oooClamp(1 - rect.top / viewH));

      const live = oooPoseAt(reduce ? 1 : q);
      const liveScale = oooLerp(1, finalScale, live.t) * (reduce ? 1 : 0.95 + 0.05 * enter);
      const liveSpread = live.spread + (reduce ? 0 : (1 - enter) * 0.12);
      mark.style.transform = `translate3d(-50%, calc(-50% + ${centerDy * (1 - live.m)}px), 0) scale(${liveScale})`;
      mark.style.opacity = enter.toFixed(3);
      mark.style.setProperty("--spread", `${liveSpread.toFixed(4)}em`);

      section.style.setProperty("--ooo-memory", oooRamp(q, ...OOO_REVEAL.memory).toFixed(3));
      section.style.setProperty("--ooo-became", oooRamp(q, ...OOO_REVEAL.became).toFixed(3));
      section.style.setProperty("--ooo-learn", oooRamp(q, ...OOO_REVEAL.learn).toFixed(3));
      section.dataset.learn = q >= OOO_REVEAL.learn[0] ? "on" : "off";

      const settle = oooRamp(q, ...OOO_REVEAL.settle);
      const flat = reduce ? 0 : oooEase(r / 0.6);
      const fade = 1 - oooRamp(r, reduce ? 0.2 : 0.7, 1);

      OOO_TRACES.forEach((trace, k) => {
        const el = traceRefs.current[k];
        if (!el) return;
        const pose = oooPoseAt(trace.at);
        const deposit = oooRamp(q, trace.at + 0.03, trace.at + 0.14);
        const scale = oooLerp(1, finalScale, pose.t) * (1 + trace.depth * settle);
        const y = oooLerp(centerDy * (1 - pose.m), lineDy, flat);
        const sx = scale * (1 + 0.3 * flat);
        const sy = scale * oooLerp(1, 0.014, flat);
        el.style.transform = `translate3d(-50%, calc(-50% + ${y}px), 0) scale(${sx}, ${sy})`;
        el.style.setProperty("--spread", `${oooLerp(pose.spread, 0.3 + k * 0.12, flat).toFixed(4)}em`);
        el.style.opacity = (trace.alpha * deposit * oooLerp(0.4, 1, settle) * fade).toFixed(3);
      });

      line.style.transform = `translateX(-50%) scaleX(${reduce ? 1 : oooRamp(r, 0.3, 0.75).toFixed(4)})`;
      line.style.opacity = (oooRamp(r, 0.25, 0.5) * fade).toFixed(3);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const relayout = () => {
      measure();
      schedule();
    };

    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      section.dataset.live = on ? "on" : "off";
      if (on) {
        window.addEventListener("scroll", schedule, { passive: true });
        schedule();
      } else {
        window.removeEventListener("scroll", schedule);
      }
    };

    const observer = new IntersectionObserver(([entry]) => listen(entry.isIntersecting), {
      rootMargin: "50% 0px",
    });
    observer.observe(track);

    measure();
    render();
    window.addEventListener("resize", relayout);
    media.addEventListener("change", schedule);
    document.fonts?.ready.then(relayout).catch(() => undefined);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      listen(false);
      window.removeEventListener("resize", relayout);
      media.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="esi-ooo"
      id="ooo"
      aria-labelledby="esi-ooo-title"
      data-learn="off"
      data-live="off"
    >
      <div ref={trackRef} className="esi-ooo__track">
        <div ref={stageRef} className="esi-ooo__stage">
          <span ref={lineRef} className="esi-ooo__trace-line" aria-hidden="true" />
          <div className="esi-ooo__compose">
            <div ref={slotRef} className="esi-ooo__slot">
              {OOO_TRACES.map((trace, k) => (
                <OooMark
                  key={trace.at}
                  markRef={(el) => {
                    traceRefs.current[k] = el;
                  }}
                  className="esi-ooo__mark esi-ooo__mark--trace"
                  trace={k}
                />
              ))}
              <OooMark markRef={markRef} className="esi-ooo__mark esi-ooo__mark--live" />
            </div>
            <h2 id="esi-ooo-title" className="sr-only">
              OOO.
            </h2>
            <p className="esi-ooo__line esi-ooo__line--memory">Memory for physical creation.</p>
            <p className="esi-ooo__line esi-ooo__line--became">
              What you make should remember how it became.
            </p>
            <button
              ref={learnRef}
              type="button"
              className="esi-ooo__learn"
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
              onClick={() => setSheetOpen(true)}
            >
              <span>Learn about OOO</span>
              <span className="esi-ooo__learn-plus" aria-hidden="true">
                <span className="esi-ooo__learn-plus-icon" />
              </span>
            </button>
          </div>
        </div>
      </div>

      {sheetOpen ? (
        <ScrollNoteSheet
          sheet={OOO_SHEET}
          onClose={() => {
            setSheetOpen(false);
            learnRef.current?.focus();
          }}
        />
      ) : null}
    </section>
  );
}

function OooMark({
  markRef,
  className,
  trace,
}: {
  markRef: Ref<HTMLDivElement>;
  className: string;
  trace?: number;
}) {
  return (
    <div ref={markRef} className={className} data-trace={trace} aria-hidden="true">
      <span className="esi-ooo__o">
        <span className="esi-ooo__glyph">O</span>
      </span>
      <span className="esi-ooo__o">
        <span className="esi-ooo__glyph">O</span>
      </span>
      <span className="esi-ooo__o">
        <span className="esi-ooo__glyph">
          O{trace === undefined ? <span className="esi-ooo__dot">.</span> : null}
        </span>
      </span>
    </div>
  );
}
