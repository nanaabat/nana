"use client";

import type { AnimationEvent, ReactElement } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Scroll cinema with two interactive gates (merge choice, PM restart).
 * Phase 1: pointer taps a CAD SOFTWARE tile → dark CAD canvas zooms in; rail
 * opacity still keys off scroll. Sam then Alex ping before merge/branch.
 */

const STROKE = "rgba(255,255,255,0.9)";
const STROKE_DIM = "rgba(255,255,255,0.48)";
const STROKE_FAINT = "rgba(255,255,255,0.22)";
const STROKE_GHOST = "rgba(255,255,255,0.34)";

type PhaseRange = { start: number; end: number };

/** 14 beats — indices 0..13 */
const PHASE_RANGES: PhaseRange[] = [
  { start: 0.00, end: 0.05 }, // 0 BLANK
  { start: 0.05, end: 0.12 }, // 1 CONNECT (CAD launch + rail prime)
  { start: 0.12, end: 0.20 }, // 2 TRACES
  { start: 0.20, end: 0.27 }, // 3 DRAFT
  { start: 0.27, end: 0.34 }, // 4 DIMENSION
  { start: 0.34, end: 0.41 }, // 5 PING SAM
  { start: 0.41, end: 0.49 }, // 6 PING ALEX (second collab)
  { start: 0.49, end: 0.58 }, // 7 DECIDE (merge gate)
  { start: 0.58, end: 0.65 }, // 8 OUTCOME
  { start: 0.65, end: 0.73 }, // 9 SHIP v12
  { start: 0.73, end: 0.80 }, // 10 CLIENT context
  { start: 0.80, end: 0.87 }, // 11 PM ASK (second gate)
  { start: 0.87, end: 0.93 }, // 12 PM OUTCOME
  { start: 0.93, end: 1.00 }, // 13 HERO (reference art)
];

/** Raw scroll must pass these before story advances; story itself caps below phase end so transforms stay in the flat zone (avoids layout jump at gates). */
const MERGE_RAW_GATE = PHASE_RANGES[7].end;
const MERGE_STORY_HOLD = MERGE_RAW_GATE - 0.005;
const PM_RAW_GATE = PHASE_RANGES[11].end;
const PM_STORY_HOLD = PM_RAW_GATE - 0.005;
const AUTO_PICK_DELAY_MS = 2600;

/* Near-flat camera profile for calmer continuity. */
const PHASE_SCALES = [0.992, 0.996, 0.999, 1.002, 1.002, 1.0, 1.0, 0.998, 1.0, 1.002, 0.999, 0.998, 1.0, 1.002];

type Panel = {
  id: string;
  position: "tl" | "tr" | "bl" | "br" | "bc" | "mid";
  tag: string;
  highlight: string;
  rest: string;
  phase: number;
};

const PANELS: Panel[] = [
  { id: "blank", position: "tl", tag: "v00 · BLANK", highlight: "The clock starts.", rest: "Your timeline is already listening.", phase: 0 },
  {
    id: "connect",
    position: "tr",
    tag: "OPEN CAD",
    highlight: "Watch the cursor.",
    rest: "The cursor hovers the CAD SOFTWARE tile and clicks — a blank CAD workspace zooms in (no photo). The version rail wakes as you move toward traces.",
    phase: 1,
  },
  {
    id: "traces",
    position: "bl",
    tag: "v02 · LINES",
    highlight: "Lines find the car.",
    rest: "Strokes resolve into a single silhouette — vector only, no photo layer. What you trace is what ships.",
    phase: 2,
  },
  { id: "draft", position: "tl", tag: "v05 · DRAFT", highlight: "Mass locks.", rest: "Glass, wheels, stance — all versioned.", phase: 3 },
  { id: "dimension", position: "tr", tag: "v06 · 3D", highlight: "Depth reads instantly.", rest: "Scrub any angle; nothing is thrown away.", phase: 4 },
  { id: "sam", position: "tl", tag: "v06.1 · SAM", highlight: "First collaborator.", rest: "Front aero moves — the rest of your surface stays true.", phase: 5 },
  { id: "alex", position: "br", tag: "v06.2 · ALEX", highlight: "Second thread — before you merge.", rest: "Illustration pass lands on the same commit stream. You see both deltas before one line wins.", phase: 6 },
  {
    id: "decide",
    position: "mid",
    tag: "v07 · CHOOSE",
    highlight: "Their update is here — you choose how it meets your line.",
    rest: "Merge folds Sam and Alex into the body you are building. Branch keeps a parallel line you own so you can compare or ask before anything becomes one stamp.",
    phase: 7,
  },
  { id: "outcome", position: "bc", tag: "v07 · OUTCOME", highlight: "Your pick, rendered.", rest: "Two cars vs one car — no ambiguity.", phase: 8 },
  { id: "ship", position: "bc", tag: "v12 · SHIP", highlight: "Ship moment.", rest: "What the client sees — still rewirable.", phase: 9 },
  { id: "client", position: "tl", tag: "REVIEW", highlight: "They love the direction.", rest: "Then they ask for a pivot.", phase: 10 },
  { id: "pm", position: "mid", tag: "PM · DECIDE", highlight: "Restart from v06 or stay on v12?", rest: "Tap — the scroll will not move past until you answer.", phase: 11 },
  { id: "pmout", position: "bc", tag: "PATH", highlight: "Two futures.", rest: "Restart anchors memory at v06. Stay keeps v12 as king and opens a new branch instead.", phase: 12 },
  {
    id: "hero",
    position: "br",
    tag: "TARGET",
    highlight: "The line you chase.",
    rest: "Same iso form from traces through ship — one spine, no separate render pass.",
    phase: 13,
  },
];

type RailDot = { id: string; label: string; pos: number };

/** Bottom HUD timeline — full opacity once the connect scroll gate has passed. */
const RAIL_DOTS: RailDot[] = [
  { id: "esi", label: "ESI", pos: 0.06 },
  { id: "v02", label: "v02", pos: 0.18 },
  { id: "v06", label: "v06", pos: 0.32 },
  { id: "v062", label: "v06.2", pos: 0.40 },
  { id: "v07", label: "v07", pos: 0.52 },
  { id: "v12", label: "v12", pos: 0.68 },
  { id: "pm", label: "PM", pos: 0.82 },
  { id: "fin", label: "FIN", pos: 0.94 },
];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function phaseOpacity(p: number, start: number, end: number, fade = 0.02): number {
  const a = start - fade;
  const b = end + fade;
  if (p <= a || p >= b) return 0;
  if (p < start) return (p - a) / fade;
  if (p > end) return 1 - (p - end) / fade;
  return 1;
}

function phaseLocal(p: number, start: number, end: number): number {
  return clamp01((p - start) / (end - start));
}

function phaseTransform(p: number, start: number, end: number, fade = 0.035): number {
  if (p < start - fade) return -1;
  if (p > end + fade) return 1;
  if (p < start) return (p - start) / fade;
  if (p > end) return (p - end) / fade;
  return 0;
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function computeScale(p: number): number {
  let idx = PHASE_RANGES.length - 1;
  for (let i = 0; i < PHASE_RANGES.length; i += 1) {
    if (p < PHASE_RANGES[i].end) {
      idx = i;
      break;
    }
  }
  const range = PHASE_RANGES[idx];
  const localT = clamp01((p - range.start) / (range.end - range.start));
  const cur = PHASE_SCALES[idx];
  const nxt = PHASE_SCALES[Math.min(idx + 1, PHASE_SCALES.length - 1)];
  return cur + (nxt - cur) * easeInOut(localT);
}

const ISO_OFFSET_X = 62;
const ISO_OFFSET_Y = -40;

const BODY_STOCK =
  "M 0 200 L 0 138 L 24 112 L 208 100 L 292 100 L 332 62 L 486 56 L 542 90 L 582 118 L 716 122 L 752 142 L 762 172 L 762 200 Z";

const BODY_AGGRESSIVE =
  "M 0 200 L 0 138 L 24 112 L 208 100 L 292 100 L 332 62 L 486 56 L 542 90 L 582 118 L 716 122 L 758 138 L 778 168 L 782 200 Z";

/** Alex pass — roof graphic / livery tweak (different from Sam bumper). */
const BODY_ALEX =
  "M 0 200 L 0 138 L 24 112 L 208 100 L 292 100 L 332 62 L 486 56 L 542 90 L 582 118 L 716 122 L 752 142 L 762 172 L 762 200 Z";

const BODY_REBIRTH =
  "M 0 200 L 0 132 L 32 104 L 220 92 L 312 94 L 358 52 L 518 46 L 572 84 L 608 118 L 728 120 L 758 148 L 762 188 L 762 200 Z";

const WINDOW_STOCK = "M 300 118 L 332 62 L 478 58 L 512 118 Z";
const WINDOW_REBIRTH = "M 318 118 L 358 52 L 512 48 L 548 118 Z";

/** Trace + draft outline (Superbird-style wing, ¾ front). IsoCar3D uses BODY_STOCK / variants. */
const TRACE_A =
  "M 36 200 L 34 176 L 58 148 L 102 132 L 148 120 L 172 88 Q 188 52 222 36 Q 258 30 284 42";
const TRACE_B =
  "M 284 42 Q 330 58 392 78 L 468 90 Q 548 102 618 118 Q 682 138 722 158";
const TRACE_C = "M 722 158 Q 752 182 758 200 L 620 198 L 380 200 L 140 199 L 36 200";

const MUSCLE_DRAFT_BODY =
  "M 36 200 L 34 176 L 58 148 L 102 132 L 148 120 L 172 88 Q 188 52 222 36 Q 258 30 284 42 Q 330 58 392 78 L 468 90 Q 548 102 618 118 Q 682 138 722 158 Q 752 182 758 200 L 36 200 Z";

const WINDOW_MUSCLE_DRAFT = "M 312 110 L 402 54 L 498 60 L 532 118 Z";

const DEPTH_STOCK: Array<[number, number]> = [
  [0, 138], [24, 112], [208, 100], [332, 62], [486, 56], [582, 118], [752, 142], [762, 172],
];
const DEPTH_AGG: Array<[number, number]> = [
  [0, 138], [24, 112], [208, 100], [332, 62], [486, 56], [582, 118], [758, 138], [778, 168],
];
const DEPTH_ALEX: Array<[number, number]> = DEPTH_STOCK;
const DEPTH_REBIRTH: Array<[number, number]> = [
  [0, 132], [32, 104], [220, 92], [358, 52], [518, 46], [608, 118], [758, 148], [762, 188],
];

const REAR_WHEEL_X = 108;
const FRONT_WHEEL_X = 688;

export function LandingScrollMachine() {
  const ref = useRef<HTMLElement>(null);
  const mergeChoiceRef = useRef<null | "branch" | "merge">(null);
  const pmChoiceRef = useRef<null | "restart" | "continue">(null);
  const mergeAutoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pmAutoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectCadOpenRef = useRef(false);
  const connectIntroPrevP1oRef = useRef(0);
  const [mergeChoice, setMergeChoice] = useState<null | "branch" | "merge">(null);
  const [pmChoice, setPmChoice] = useState<null | "restart" | "continue">(null);
  const [connectCadOpen, setConnectCadOpen] = useState(false);

  useEffect(() => {
    mergeChoiceRef.current = mergeChoice;
  }, [mergeChoice]);
  useEffect(() => {
    pmChoiceRef.current = pmChoice;
  }, [pmChoice]);
  useEffect(() => {
    connectCadOpenRef.current = connectCadOpen;
    const section = ref.current;
    if (section) {
      section.style.setProperty("--esi-sm-connect-cad", connectCadOpen ? "1" : "0");
    }
  }, [connectCadOpen]);

  const onMergePick = useCallback((c: "branch" | "merge") => {
    if (mergeAutoTimerRef.current) {
      clearTimeout(mergeAutoTimerRef.current);
      mergeAutoTimerRef.current = null;
    }
    setMergeChoice(c);
    mergeChoiceRef.current = c;
  }, []);

  const onPmPick = useCallback((c: "restart" | "continue") => {
    if (pmAutoTimerRef.current) {
      clearTimeout(pmAutoTimerRef.current);
      pmAutoTimerRef.current = null;
    }
    setPmChoice(c);
    pmChoiceRef.current = c;
  }, []);

  const openCadFromIntro = useCallback(() => {
    const section = ref.current;
    section?.classList.remove("esi-landing__sm--connect-play-intro");
    connectCadOpenRef.current = true;
    setConnectCadOpen(true);
    section?.style.setProperty("--esi-sm-connect-cad", "1");
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!mq.matches) return;
    if (mergeChoiceRef.current === null) {
      setMergeChoice("merge");
      mergeChoiceRef.current = "merge";
    }
    if (pmChoiceRef.current === null) {
      setPmChoice("restart");
      pmChoiceRef.current = "restart";
    }
    if (!connectCadOpenRef.current) {
      connectCadOpenRef.current = true;
      setConnectCadOpen(true);
    }
  }, []);

  useEffect(() => {
    const section = ref.current;
    if (!section) return;

    let rafId = 0;

    function update() {
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const sectionH = section.offsetHeight;
      const viewportH = window.innerHeight;
      const total = Math.max(1, sectionH - viewportH);
      const rawP = clamp01(-rect.top / total);

      let storyP = rawP;
      if (!mergeChoiceRef.current && rawP >= MERGE_RAW_GATE) {
        storyP = MERGE_STORY_HOLD;
      } else if (mergeChoiceRef.current && !pmChoiceRef.current && rawP >= PM_RAW_GATE) {
        storyP = PM_STORY_HOLD;
      }

      const waitMerge = !mergeChoiceRef.current && rawP >= MERGE_RAW_GATE ? 1 : 0;
      const waitPm = mergeChoiceRef.current && !pmChoiceRef.current && rawP >= PM_RAW_GATE ? 1 : 0;

      if (waitMerge && !mergeAutoTimerRef.current) {
        mergeAutoTimerRef.current = setTimeout(() => {
          if (!mergeChoiceRef.current) {
            setMergeChoice("merge");
            mergeChoiceRef.current = "merge";
          }
          mergeAutoTimerRef.current = null;
        }, AUTO_PICK_DELAY_MS);
      } else if (!waitMerge && mergeAutoTimerRef.current) {
        clearTimeout(mergeAutoTimerRef.current);
        mergeAutoTimerRef.current = null;
      }

      if (waitPm && !pmAutoTimerRef.current) {
        pmAutoTimerRef.current = setTimeout(() => {
          if (mergeChoiceRef.current && !pmChoiceRef.current) {
            setPmChoice("restart");
            pmChoiceRef.current = "restart";
          }
          pmAutoTimerRef.current = null;
        }, AUTO_PICK_DELAY_MS);
      } else if (!waitPm && pmAutoTimerRef.current) {
        clearTimeout(pmAutoTimerRef.current);
        pmAutoTimerRef.current = null;
      }

      section.style.setProperty("--esi-sm-p-raw", rawP.toFixed(4));
      section.style.setProperty("--esi-sm-p", storyP.toFixed(4));
      section.style.setProperty("--esi-sm-wait", String(waitMerge));
      section.style.setProperty("--esi-sm-wait-pm", String(waitPm));
      section.style.setProperty("--esi-sm-vis-branch", mergeChoiceRef.current === "branch" ? "1" : "0");
      section.style.setProperty("--esi-sm-vis-merge", mergeChoiceRef.current === "merge" ? "1" : "0");
      section.style.setProperty("--esi-sm-choice-lock", mergeChoiceRef.current ? "1" : "0");
      section.style.setProperty("--esi-sm-vis-pm-restart", pmChoiceRef.current === "restart" ? "1" : "0");
      section.style.setProperty("--esi-sm-vis-pm-continue", pmChoiceRef.current === "continue" ? "1" : "0");
      section.style.setProperty("--esi-sm-pm-lock", pmChoiceRef.current ? "1" : "0");
      section.style.setProperty("--esi-sm-connect-cad", connectCadOpenRef.current ? "1" : "0");
      section.style.setProperty("--esi-sm-scale", computeScale(storyP).toFixed(4));

      for (let i = 0; i < PHASE_RANGES.length; i += 1) {
        const r = PHASE_RANGES[i];
        section.style.setProperty(`--esi-sm-p${i}`, phaseOpacity(storyP, r.start, r.end).toFixed(3));
        section.style.setProperty(`--esi-sm-q${i}`, phaseLocal(storyP, r.start, r.end).toFixed(4));
        section.style.setProperty(`--esi-sm-t${i}`, phaseTransform(storyP, r.start, r.end).toFixed(3));
      }

      const connectR = PHASE_RANGES[1];
      const tracesStart = PHASE_RANGES[2].start;
      const q1 = phaseLocal(storyP, connectR.start, connectR.end);
      const p1o = phaseOpacity(storyP, connectR.start, connectR.end);

      /* Only force-open after connect (into traces) so the pointer+click can run during phase 1. */
      if (!connectCadOpenRef.current && storyP >= tracesStart + 0.012) {
        connectCadOpenRef.current = true;
        setConnectCadOpen(true);
        section.classList.remove("esi-landing__sm--connect-play-intro");
      }

      const reduceMotion =
        typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduceMotion && !connectCadOpenRef.current && p1o > 0.12) {
        connectCadOpenRef.current = true;
        setConnectCadOpen(true);
        section.classList.remove("esi-landing__sm--connect-play-intro");
      }

      /* p1o is often 1.0 while connect is fully visible — do not require p1o < 0.95 or intro never runs. */
      if (!connectCadOpenRef.current && p1o > 0.12) {
        const crossed = connectIntroPrevP1oRef.current < 0.36 && p1o >= 0.38;
        if (crossed && !reduceMotion) {
          section.classList.add("esi-landing__sm--connect-play-intro");
        }
      }
      if (p1o < 0.06 || connectCadOpenRef.current) {
        section.classList.remove("esi-landing__sm--connect-play-intro");
      }
      connectIntroPrevP1oRef.current = p1o;

      const esiLinkReady =
        connectCadOpenRef.current && (storyP >= tracesStart || q1 > 0.66);
      const railOpacity =
        storyP < connectR.start || storyP >= tracesStart || esiLinkReady ? 1 : 0.14;
      section.style.setProperty("--esi-sm-rail-opacity", railOpacity.toFixed(2));
    }

    function onScroll() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    }

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
      if (mergeAutoTimerRef.current) {
        clearTimeout(mergeAutoTimerRef.current);
        mergeAutoTimerRef.current = null;
      }
      if (pmAutoTimerRef.current) {
        clearTimeout(pmAutoTimerRef.current);
        pmAutoTimerRef.current = null;
      }
    };
  }, []);

  return (
    <section
      ref={ref}
      className={`esi-landing__sm ${connectCadOpen ? "esi-landing__sm--connect-cad-open" : ""} ${mergeChoice ? `esi-landing__sm--merge-${mergeChoice}` : ""} ${pmChoice ? `esi-landing__sm--pm-${pmChoice}` : ""}`}
      aria-label="Esi time machine — scroll, choose merge or branch, then choose PM restart path"
    >
      <div className="esi-landing__sm-sticky">
        <div className="esi-landing__sm-stage">
          <SceneBlank />
          <SceneConnect cadOpen={connectCadOpen} onIntroPointerDone={openCadFromIntro} />
          <SceneTraces />
          <SceneDraft />
          <SceneDimension />
          <ScenePingSam />
          <ScenePingAlex />
          <SceneDecide />
          <SceneOutcome />
          <SceneShip />
          <SceneClientContext />
          <ScenePmAsk />
          <ScenePmOutcome />
          <SceneHero />
        </div>

        {PANELS.map((panel) => (
          <article
            key={panel.id}
            className={`esi-landing__sm-panel esi-landing__sm-panel--${panel.position}`}
            style={{ opacity: `var(--esi-sm-p${panel.phase})` } as React.CSSProperties}
            aria-hidden={panel.phase !== 0}
          >
            <p className="esi-landing__sm-panel-tag">{panel.tag}</p>
            <p className="esi-landing__sm-panel-body">
              <strong>{panel.highlight}</strong> {panel.rest}
            </p>
          </article>
        ))}

        <div
          className="esi-landing__sm-choice-dock esi-landing__sm-choice-dock--merge"
          style={{ pointerEvents: mergeChoice ? "none" : "auto" } as React.CSSProperties}
          role="group"
          aria-label="Merge their update into your line, or branch into your own parallel line"
        >
          {!mergeChoice && (
            <>
              <p className="esi-landing__sm-choice-hint">Scroll stops here until you pick · merge their work in, or branch a line you keep</p>
              <div className="esi-landing__sm-choice-row">
                <button type="button" className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--branch" onClick={() => onMergePick("branch")}>
                  <span className="esi-landing__sm-choice-btn-k">Branch · your line</span>
                  <span className="esi-landing__sm-choice-btn-sub">Keep a parallel line you own — compare, ask, nothing forced into one stamp yet</span>
                </button>
                <button type="button" className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--merge" onClick={() => onMergePick("merge")}>
                  <span className="esi-landing__sm-choice-btn-k">Merge · fold the update in</span>
                  <span className="esi-landing__sm-choice-btn-sub">Bring Sam and Alex into the body you are building — one stamped result, history underneath</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div
          className="esi-landing__sm-choice-dock esi-landing__sm-choice-dock--pm"
          style={{ pointerEvents: mergeChoice && !pmChoice ? "auto" : "none" } as React.CSSProperties}
          role="group"
          aria-label="Restart from version six or continue on version twelve"
        >
          {mergeChoice && !pmChoice && (
            <>
              <p className="esi-landing__sm-choice-hint">PM asked for a pivot · choose where the timeline lands</p>
              <div className="esi-landing__sm-choice-row">
                <button type="button" className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--branch" onClick={() => onPmPick("restart")}>
                  <span className="esi-landing__sm-choice-btn-k">Restart from v06</span>
                  <span className="esi-landing__sm-choice-btn-sub">Anchor a new exploration at the last green light before the fork</span>
                </button>
                <button type="button" className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--merge" onClick={() => onPmPick("continue")}>
                  <span className="esi-landing__sm-choice-btn-k">Stay on v12</span>
                  <span className="esi-landing__sm-choice-btn-sub">Keep ship as king line · branch a sibling instead of rewinding</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div
          className="esi-landing__sm-rail esi-landing__sm-rail--v2"
          style={{ opacity: "var(--esi-sm-rail-opacity, 1)" } as React.CSSProperties}
          aria-hidden
        >
          <div className="esi-landing__sm-rail-track" />
          <div className="esi-landing__sm-rail-fill" />
          {RAIL_DOTS.map((d) => (
            <div
              key={d.id}
              className="esi-landing__sm-rail-dot"
              style={{
                left: `${d.pos * 100}%`,
                ["--dot-pos" as string]: d.pos.toFixed(3),
              } as React.CSSProperties}
            >
              <span className="esi-landing__sm-rail-dot-circle" />
              <span className="esi-landing__sm-rail-dot-label">{d.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function gateClass(i: number): string {
  if (i === 7) return " esi-landing__sm-scene--gate-merge";
  if (i === 11) return " esi-landing__sm-scene--gate-pm";
  return "";
}

function SceneFrame({ i, children, className = "" }: { i: number; children: React.ReactNode; className?: string }) {
  const g = gateClass(i);
  const isGate = g.length > 0;
  const style: React.CSSProperties | undefined = isGate
    ? undefined
    : {
        opacity: `var(--esi-sm-p${i})`,
      };
  return (
    <div className={`esi-landing__sm-scene esi-landing__sm-scene--p${i}${g} ${className}`.trim()} style={style} aria-hidden>
      {children}
    </div>
  );
}

type IsoVariant = "stock" | "aggressive" | "merged" | "rebirth" | "alex";

type IsoCar3DProps = {
  variant?: IsoVariant;
  depthVar?: string;
  ghost?: boolean;
  highlightChange?: boolean;
  highlightAlex?: boolean;
  motion?: boolean;
  versionLabel?: string;
  showMergeMarkers?: boolean;
  accent?: boolean;
};

function IsoCar3D({
  variant = "stock",
  depthVar = "1",
  ghost = false,
  highlightChange = false,
  highlightAlex = false,
  motion = false,
  versionLabel = "",
  showMergeMarkers = false,
  accent = false,
}: IsoCar3DProps) {
  const isRebirth = variant === "rebirth";
  const isAlex = variant === "alex";
  const isAgg = variant === "aggressive" || variant === "merged";
  const bodyD = isRebirth ? BODY_REBIRTH : isAlex ? BODY_ALEX : isAgg ? BODY_AGGRESSIVE : BODY_STOCK;
  const verts = isRebirth ? DEPTH_REBIRTH : isAlex ? DEPTH_ALEX : isAgg ? DEPTH_AGG : DEPTH_STOCK;
  const winPath = isRebirth ? WINDOW_REBIRTH : WINDOW_STOCK;
  const groupClass = ghost ? "esi-iso-car esi-iso-car--ghost" : "esi-iso-car";
  const wrapperStyle = { ["--iso-depth" as string]: depthVar } as React.CSSProperties;

  return (
    <g className={groupClass} style={wrapperStyle}>
      <ellipse className="esi-iso-shadow" cx={380 + ISO_OFFSET_X / 2} cy={205} rx={430} ry={20} />
      <path className="esi-iso-floor" d={`M 0 200 L 762 200 L ${762 + ISO_OFFSET_X} ${200 + ISO_OFFSET_Y} L ${ISO_OFFSET_X} ${200 + ISO_OFFSET_Y} Z`} />

      <g className="esi-iso-far">
        <path d={bodyD} fill="rgba(255,255,255,0.045)" stroke={STROKE_GHOST} strokeWidth="1.6" strokeLinejoin="round" />
        <path d={winPath} fill="rgba(0,0,0,0.2)" stroke="rgba(255,255,255,0.24)" strokeWidth="1" />
        <ellipse cx={REAR_WHEEL_X} cy="200" rx="29" ry="11" fill="rgba(20,22,28,0.72)" stroke="rgba(255,255,255,0.42)" strokeWidth="1.3" />
        <ellipse cx={FRONT_WHEEL_X} cy="200" rx="29" ry="11" fill="rgba(20,22,28,0.72)" stroke="rgba(255,255,255,0.42)" strokeWidth="1.3" />
      </g>

      <g className="esi-iso-edges">
        {verts.map(([x, y], idx) => (
          <line key={idx} x1={x} y1={y} x2={x + ISO_OFFSET_X} y2={y + ISO_OFFSET_Y} pathLength={1} />
        ))}
      </g>

      <g className="esi-iso-near">
        <path d={bodyD} fill="rgba(255,255,255,0.075)" stroke={STROKE} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M 258 106 L 334 62 L 486 56 L 544 92" fill="none" stroke="rgba(255,255,255,0.74)" strokeWidth="1.15" strokeLinejoin="round" />
        <path d={winPath} fill="rgba(5,8,14,0.5)" stroke="rgba(255,255,255,0.42)" strokeWidth="1.15" />
        <line x1="410" y1="62" x2="410" y2="118" stroke="rgba(255,255,255,0.34)" strokeWidth="1" />
        <line x1="350" y1="118" x2="350" y2="200" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <line x1="500" y1="118" x2="500" y2="200" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
        <line x1="30" y1="196" x2="736" y2="196" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
        <line x1="688" y1="128" x2="746" y2="138" stroke="rgba(255,255,255,0.72)" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="718" cy="133" rx="34" ry="4" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" />

        {isAlex && (
          <g>
            <path d="M 314 74 L 522 60 L 538 76 L 330 90 Z" fill="rgba(180,220,255,0.12)" stroke="rgba(180,220,255,0.6)" strokeWidth="1.1" />
          </g>
        )}

        {accent && (
          <g className="esi-iso-accent">
            <path d="M 380 118 L 420 200" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" strokeDasharray="3 4" />
          </g>
        )}

        <Wheel cx={REAR_WHEEL_X} cy={200} motion={motion} large={isRebirth} />
        <Wheel cx={FRONT_WHEEL_X} cy={200} motion={motion} large={isRebirth} />
      </g>

      {highlightChange && (
        <g className="esi-iso-highlight">
          <circle cx={isAgg ? 770 : 755} cy="158" r="34" fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="1.35" strokeDasharray="4 4" />
        </g>
      )}

      {highlightAlex && (
        <g className="esi-iso-highlight-alex">
          <rect x="312" y="60" width="224" height="32" rx="4" fill="none" stroke="rgba(180,220,255,0.8)" strokeWidth="1.45" strokeDasharray="4 3" />
        </g>
      )}

      {showMergeMarkers && (
        <g className="esi-iso-merge-marks">
          <circle cx="404" cy="62" r="4" fill="rgba(255,255,255,0.9)" />
          <circle cx="444" cy="62" r="4" fill="rgba(180,220,255,0.9)" />
          <circle cx="484" cy="62" r="4" fill="rgba(255,255,255,0.58)" />
        </g>
      )}

      {versionLabel && (
        <g transform="translate(381, -34)">
          <text x="0" y="0" textAnchor="middle" fontFamily="ui-monospace" fontSize="11" letterSpacing="4" fill={STROKE_DIM}>{versionLabel}</text>
        </g>
      )}

      {motion && (
        <g className="esi-iso-speed" aria-hidden>
          <line x1="-120" y1="115" x2="-35" y2="115" />
          <line x1="-180" y1="155" x2="-45" y2="155" />
          <line x1="-150" y1="178" x2="-38" y2="178" />
          <line x1="-100" y1="200" x2="-22" y2="200" />
        </g>
      )}
    </g>
  );
}

function Wheel({ cx, cy, motion = false, large = false }: { cx: number; cy: number; motion?: boolean; large?: boolean }) {
  const rx = large ? 35 : 33;
  const ry = large ? 15 : 14;
  const rin = large ? 24 : 22;
  const riny = large ? 10 : 9;
  const spokes = Array.from({ length: 5 }, (_, k) => {
    const angle = (k / 5) * Math.PI * 2;
    return { x2: cx + Math.cos(angle) * rin, y2: cy + Math.sin(angle) * riny };
  });
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="rgba(10,12,18,0.98)" stroke="rgba(255,255,255,0.74)" strokeWidth="1.8" />
      <ellipse cx={cx} cy={cy} rx={rin} ry={riny} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
      <g className={motion ? "esi-iso-wheel-spin" : ""} style={{ transformOrigin: `${cx}px ${cy}px` }}>
        {spokes.map((s, k) => (
          <line key={k} x1={cx} y1={cy} x2={s.x2} y2={s.y2} stroke="rgba(255,255,255,0.42)" strokeWidth="1.05" strokeLinecap="round" />
        ))}
      </g>
      <circle cx={cx} cy={cy} r="3.2" fill="rgba(255,255,255,0.9)" />
    </g>
  );
}

function SceneBlank() {
  return (
    <SceneFrame i={0}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g className="esi-sm-drift">
          {Array.from({ length: 18 }, (_, i) => (
            <line key={`v-${i}`} x1={120 + i * 60} y1={80} x2={120 + i * 60} y2={520} stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="2 6" />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`h-${i}`} x1={120} y1={80 + i * 60} x2={1080} y2={80 + i * 60} stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="2 6" />
          ))}
        </g>
        <rect x="120" y="80" width="960" height="440" rx="8" fill="none" stroke={STROKE_FAINT} strokeWidth="1.2" />
        <circle cx="600" cy="300" r="5" fill="rgba(255,255,255,0.95)" className="esi-sm-blink" />
      </svg>
    </SceneFrame>
  );
}

/** Blank CAD shell (no bitmap) — zoom target after pointer. */
const CAD_OUTER = { x: 96, y: 48, w: 1008, h: 504, rx: 22 };
const CAD_GRID_INSET = 28;
const CAD_GRID_STEP = 28;
const CAD_LINE_GRID: ReactElement[] = (() => {
  const x0 = CAD_OUTER.x + CAD_GRID_INSET;
  const y0 = CAD_OUTER.y + CAD_GRID_INSET;
  const x1 = CAD_OUTER.x + CAD_OUTER.w - CAD_GRID_INSET;
  const y1 = CAD_OUTER.y + CAD_OUTER.h - CAD_GRID_INSET;
  const lines: ReactElement[] = [];
  let k = 0;
  for (let x = x0; x <= x1; x += CAD_GRID_STEP) {
    lines.push(
      <line
        key={`cad-v-${k++}`}
        x1={x}
        y1={y0}
        x2={x}
        y2={y1}
        stroke="rgba(255,255,255,0.06)"
        strokeWidth="0.75"
        strokeDasharray="3 8"
      />,
    );
  }
  for (let y = y0; y <= y1; y += CAD_GRID_STEP) {
    lines.push(
      <line
        key={`cad-h-${k++}`}
        x1={x0}
        y1={y}
        x2={x1}
        y2={y}
        stroke="rgba(255,255,255,0.06)"
        strokeWidth="0.75"
        strokeDasharray="3 8"
      />,
    );
  }
  return lines;
})();

type SceneConnectProps = {
  cadOpen: boolean;
  onIntroPointerDone: () => void;
};

/** Dock tile + pointer; blank CAD workspace zooms in (vector only, no photo). */
function SceneConnect({ cadOpen, onIntroPointerDone }: SceneConnectProps) {
  const introTapFiredRef = useRef(false);

  useEffect(() => {
    if (!cadOpen) introTapFiredRef.current = false;
  }, [cadOpen]);

  const onPointerAnimEnd = useCallback(
    (e: AnimationEvent<SVGGElement>) => {
      if (e.animationName !== "esi-connect-pointer-tap") return;
      if (introTapFiredRef.current) return;
      introTapFiredRef.current = true;
      onIntroPointerDone();
    },
    [onIntroPointerDone],
  );

  return (
    <SceneFrame i={1}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--connect" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <defs>
          <filter id="esi-connect-float" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="rgba(0,0,0,0.35)" floodOpacity="1" />
          </filter>
          <linearGradient id="esi-connect-pointer-grad" x1="0%" y1="0%" x2="95%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#f1f2f4" />
            <stop offset="100%" stopColor="#e4e5ea" />
          </linearGradient>
          <filter
            id="esi-connect-pointer-air"
            x="-80%"
            y="-80%"
            width="260%"
            height="260%"
            colorInterpolationFilters="sRGB"
          >
            <feDropShadow in="SourceGraphic" dx="0" dy="1.5" stdDeviation="1.35" floodColor="#000000" floodOpacity="0.38" result="s1" />
            <feDropShadow in="SourceGraphic" dx="0" dy="5" stdDeviation="5" floodColor="#000000" floodOpacity="0.14" result="s2" />
            <feMerge>
              <feMergeNode in="s2" />
              <feMergeNode in="s1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id="esi-connect-cad-clip">
            <rect x={CAD_OUTER.x} y={CAD_OUTER.y} width={CAD_OUTER.w} height={CAD_OUTER.h} rx={CAD_OUTER.rx} />
          </clipPath>
        </defs>

        <g className="esi-sm-connect-dolly">
          {/* Bottom launch tile (under canvas so zoom reads on top) */}
          <g className="esi-sm-connect-launch">
            <rect
              x="488"
              y="452"
              width="224"
              height="76"
              rx="14"
              fill="rgba(36, 38, 44, 0.96)"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="1"
              filter="url(#esi-connect-float)"
            />
            <rect x="504" y="468" width="44" height="44" rx="10" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
            <text x="526" y="496" textAnchor="middle" fontFamily="ui-monospace" fontSize="11" fontWeight="700" fill="rgba(255,255,255,0.85)">
              C
            </text>
            <text x="612" y="488" textAnchor="middle" fontFamily="ui-monospace" fontSize="9" fontWeight="600" letterSpacing="3" fill="rgba(255,255,255,0.55)">
              CAD
            </text>
            <text x="612" y="506" textAnchor="middle" fontFamily="ui-monospace" fontSize="9" fontWeight="600" letterSpacing="2" fill="rgba(255,255,255,0.55)">
              SOFTWARE
            </text>
          </g>

          <g className="esi-sm-connect-cad-viewport">
            <g clipPath="url(#esi-connect-cad-clip)">
              <rect x={CAD_OUTER.x} y={CAD_OUTER.y} width={CAD_OUTER.w} height={CAD_OUTER.h} fill="#0c0c0f" />
              <g className="esi-sm-connect-cad-grid">{CAD_LINE_GRID}</g>
              <circle cx="600" cy="300" r="2.5" fill="rgba(210, 214, 222, 0.9)" />
            </g>
            <rect
              x={CAD_OUTER.x}
              y={CAD_OUTER.y}
              width={CAD_OUTER.w}
              height={CAD_OUTER.h}
              rx={CAD_OUTER.rx}
              fill="none"
              stroke="rgba(220, 224, 232, 0.22)"
              strokeWidth="1.1"
              className="esi-sm-connect-cad-chrome"
            />
          </g>

          <g className="esi-sm-connect-pointer" filter="url(#esi-connect-pointer-air)" onAnimationEnd={onPointerAnimEnd}>
            <path
              fill="url(#esi-connect-pointer-grad)"
              stroke="rgba(12,14,22,0.52)"
              strokeWidth="1.05"
              strokeLinejoin="round"
              strokeLinecap="round"
              d="M 0 0 L 0 18.6 L 6.85 15.05 L 11.35 30.15 Q 12.35 32.15 14.55 31.05 L 16.85 29.35 L 13.05 12.95 L 20.95 12.95 Q 22.75 12.95 21.15 11.05 L 1.9 0.15 Q 0.65 -0.45 0 0 Z"
            />
            <path
              fill="rgba(255,255,255,0.42)"
              d="M 1.35 2.8 L 1.35 14.2 L 6.1 12.15 L 9.85 4.35 Q 5.2 1.85 1.35 2.8 Z"
            />
          </g>
        </g>
      </svg>
    </SceneFrame>
  );
}

function SceneTraces() {
  return (
    <SceneFrame i={2}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <line x1="160" y1="400" x2="1040" y2="400" stroke="rgba(255,255,255,0.14)" strokeWidth="1" strokeDasharray="2 5" />
        <g transform="translate(220, 200)">
          <path
            className="esi-sm-trace-silhouette"
            d={MUSCLE_DRAFT_BODY}
            fill="rgba(255,255,255,0.04)"
            stroke="none"
          />
          <path className="esi-sm-draw esi-sm-draw--trace-a" pathLength={1} d={TRACE_A} fill="none" stroke={STROKE} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path className="esi-sm-draw esi-sm-draw--trace-b" pathLength={1} d={TRACE_B} fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path className="esi-sm-draw esi-sm-draw--trace-c" pathLength={1} d={TRACE_C} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={REAR_WHEEL_X} cy="200" r="10" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" strokeDasharray="2 3" className="esi-sm-trace-wheel" />
          <circle cx={FRONT_WHEEL_X} cy="200" r="10" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" strokeDasharray="2 3" className="esi-sm-trace-wheel" />
        </g>
      </svg>
    </SceneFrame>
  );
}

function SceneDraft() {
  return (
    <SceneFrame i={3}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g transform="translate(220, 200)">
          <path className="esi-sm-draw esi-sm-draw--draft-body" pathLength={1} d={MUSCLE_DRAFT_BODY} fill="none" stroke={STROKE} strokeWidth="2.6" strokeLinejoin="round" />
          <path className="esi-sm-draw esi-sm-draw--draft-base" pathLength={1} d="M 0 200 L 762 200" fill="none" stroke={STROKE} strokeWidth="2.4" strokeLinecap="round" />
          <g className="esi-sm-fade-in esi-sm-fade-in--draft-window">
            <path d={WINDOW_MUSCLE_DRAFT} fill="rgba(0,0,0,0.36)" stroke={STROKE_DIM} strokeWidth="1.4" />
            <line x1="448" y1="58" x2="448" y2="118" stroke="rgba(255,255,255,0.44)" strokeWidth="1" />
          </g>
          <circle cx={REAR_WHEEL_X} cy="200" r="34" fill="rgba(12,14,20,0.98)" stroke={STROKE} strokeWidth="2" className="esi-sm-pop esi-sm-pop--draft-wheel-a" />
          <circle cx={FRONT_WHEEL_X} cy="200" r="34" fill="rgba(12,14,20,0.98)" stroke={STROKE} strokeWidth="2" className="esi-sm-pop esi-sm-pop--draft-wheel-b" />
        </g>
      </svg>
    </SceneFrame>
  );
}

function SceneDimension() {
  return (
    <SceneFrame i={4}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g transform="translate(220, 200)">
          <IsoCar3D depthVar="var(--esi-sm-q4)" versionLabel="v06 · DIMENSION" />
        </g>
        <g transform="translate(140, 540)" className="esi-sm-3d-axes">
          <line x1="0" y1="0" x2="44" y2="0" stroke={STROKE_DIM} strokeWidth="1.4" />
          <text x="50" y="4" fontFamily="ui-monospace" fontSize="10" letterSpacing="3" fill={STROKE_DIM}>X</text>
          <line x1="0" y1="0" x2="0" y2="-44" stroke={STROKE_DIM} strokeWidth="1.4" />
          <text x="-12" y="-46" fontFamily="ui-monospace" fontSize="10" letterSpacing="3" fill={STROKE_DIM}>Y</text>
          <line x1="0" y1="0" x2="32" y2="-32" stroke="rgba(255,255,255,0.75)" strokeWidth="1.6" />
          <text x="38" y="-32" fontFamily="ui-monospace" fontSize="10" letterSpacing="3" fill="rgba(255,255,255,0.75)">Z+</text>
        </g>
      </svg>
    </SceneFrame>
  );
}

function ScenePingSam() {
  return (
    <SceneFrame i={5}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g transform="translate(220, 200)">
          <IsoCar3D versionLabel="YOURS · v06" />
        </g>
        <g transform="translate(420, 70)">
          <g className="esi-sm-ping-toast">
            <rect x="0" y="0" width="360" height="56" rx="28" fill="rgba(16,18,24,0.9)" stroke="rgba(255,255,255,0.3)" strokeWidth="1.2" />
            <circle cx="32" cy="28" r="18" fill="rgba(255,255,255,0.95)" />
            <text x="32" y="34" textAnchor="middle" fontFamily="ui-monospace" fontSize="14" fontWeight="600" fill="rgba(16,18,24,0.95)">S</text>
            <text x="62" y="22" fontFamily="ui-monospace" fontSize="11" letterSpacing="3" fill={STROKE_DIM}>SAM</text>
            <text x="62" y="42" fontFamily="ui-monospace" fontSize="13" fontWeight="600" fill="rgba(255,255,255,0.95)">v06.1 · front aero</text>
          </g>
        </g>
      </svg>
    </SceneFrame>
  );
}

function ScenePingAlex() {
  return (
    <SceneFrame i={6}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g transform="translate(220, 200)">
          <IsoCar3D variant="aggressive" versionLabel="v06.1 · with Sam" />
        </g>
        <g transform="translate(400, 72)">
          <g className="esi-sm-alex-toast">
            <rect x="0" y="0" width="400" height="56" rx="28" fill="rgba(14,18,28,0.92)" stroke="rgba(180,220,255,0.45)" strokeWidth="1.2" />
            <circle cx="32" cy="28" r="18" fill="rgba(180,220,255,0.95)" />
            <text x="32" y="34" textAnchor="middle" fontFamily="ui-monospace" fontSize="14" fontWeight="700" fill="rgba(16,18,24,0.95)">A</text>
            <text x="62" y="22" fontFamily="ui-monospace" fontSize="11" letterSpacing="3" fill={STROKE_DIM}>ALEX · ILLUSTRATION</text>
            <text x="62" y="42" fontFamily="ui-monospace" fontSize="13" fontWeight="600" fill="rgba(255,255,255,0.95)">v06.2 · livery + roof graphic</text>
          </g>
        </g>
      </svg>
    </SceneFrame>
  );
}

/** Minimal branch diagram — two parallel tracks (you vs them), no stacked cars. */
function DecideBranchLanes() {
  const lanes = [
    { y: 0, label: "YOU", sub: "your line" },
    { y: 88, label: "SAM · ALEX", sub: "parallel thread" },
  ];
  return (
    <g transform="translate(118, 248)" className="esi-sm-decide-branch-lanes">
      {lanes.map(({ y, label, sub }) => (
        <g key={label} transform={`translate(0, ${y})`}>
          <line x1="0" y1="0" x2="364" y2="0" stroke="rgba(255,255,255,0.22)" strokeWidth="1.25" strokeDasharray="5 7" strokeLinecap="round" />
          <circle cx="14" cy="0" r="9" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
          <text x="34" y="5" fontFamily="ui-monospace, monospace" fontSize="12" fontWeight="600" letterSpacing="0.12em" fill="rgba(255,255,255,0.92)">
            {label}
          </text>
          <text x="168" y="5" fontFamily="ui-monospace, monospace" fontSize="10" letterSpacing="0.14em" fill={STROKE_DIM}>
            {sub}
          </text>
        </g>
      ))}
    </g>
  );
}

function SceneDecide() {
  return (
    <SceneFrame i={7}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--decide" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <rect x="80" y="108" width="420" height="372" rx="14" fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.32)" strokeWidth="1.25" strokeDasharray="7 5" />
        <text x="290" y="148" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="13" letterSpacing="0.42em" fill="rgba(255,255,255,0.92)">
          BRANCH
        </text>
        <text x="290" y="176" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="9" letterSpacing="0.22em" fill={STROKE_DIM}>
          TWO LINES · STAY PARALLEL
        </text>
        <DecideBranchLanes />

        <rect x="700" y="108" width="420" height="372" rx="14" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.42)" strokeWidth="1.5" />
        <text x="910" y="148" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="13" letterSpacing="0.42em" fill="rgba(255,255,255,0.95)">
          MERGE
        </text>
        <text x="910" y="176" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="9" letterSpacing="0.22em" fill={STROKE_DIM}>
          ONE LINE · ONE STAMP
        </text>
        <g transform="translate(820, 248) scale(0.46)">
          <IsoCar3D variant="merged" versionLabel="" />
        </g>
      </svg>
    </SceneFrame>
  );
}

function SceneOutcome() {
  return (
    <SceneFrame i={8}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g className="esi-sm-outcome-branch">
          <rect x="40" y="80" width="1120" height="440" rx="16" fill="rgba(0,0,0,0.25)" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
          <line x1="600" y1="100" x2="600" y2="500" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeDasharray="4 6" />
          <text x="300" y="130" textAnchor="middle" fontFamily="ui-monospace" fontSize="14" letterSpacing="8" fill="rgba(255,255,255,0.92)">LINE A</text>
          <text x="900" y="130" textAnchor="middle" fontFamily="ui-monospace" fontSize="14" letterSpacing="8" fill="rgba(180,220,255,0.95)">LINE B</text>
          <g transform="translate(80, 200) scale(0.55)">
            <g className="esi-sm-out-branch-slide-a">
              <IsoCar3D versionLabel="YOUR BRANCH" />
            </g>
          </g>
          <g transform="translate(640, 200) scale(0.55)">
            <g className="esi-sm-out-branch-slide-b">
              <IsoCar3D variant="aggressive" versionLabel="SAM + ALEX · PARALLEL" highlightChange highlightAlex />
            </g>
          </g>
          <text x="600" y="520" textAnchor="middle" fontFamily="ui-monospace" fontSize="11" letterSpacing="4" fill={STROKE_DIM}>ASK IN EITHER THREAD · MERGE LATER IF YOU WANT</text>
        </g>
        <g className="esi-sm-outcome-merge">
          <rect x="200" y="100" width="800" height="400" rx="20" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
          <g transform="translate(220, 160) scale(0.78)">
            <IsoCar3D variant="merged" versionLabel="v07 · SINGLE LINE" showMergeMarkers accent />
          </g>
          <g transform="translate(940, 340)">
            <rect x="-40" y="-40" width="80" height="80" rx="10" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeDasharray="3 4" className="esi-sm-outcome-stamp" />
            <polyline points="-18,4 -2,22 22,-14" fill="none" stroke="rgba(255,255,255,0.98)" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    </SceneFrame>
  );
}

function SceneShip() {
  return (
    <SceneFrame i={9}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <line x1="120" y1="450" x2="1080" y2="450" stroke="rgba(255,255,255,0.28)" />
        <g transform="translate(220, 210)">
          <g className="esi-sm-ship-body">
            <IsoCar3D variant="merged" motion accent versionLabel="v12 · SHIP" />
          </g>
        </g>
      </svg>
    </SceneFrame>
  );
}

function SceneClientContext() {
  return (
    <SceneFrame i={10}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g transform="translate(380, 72)">
          <g className="esi-sm-client-toast">
            <rect x="0" y="0" width="440" height="58" rx="29" fill="rgba(16,18,24,0.92)" stroke="rgba(255,255,255,0.32)" strokeWidth="1.2" />
            <circle cx="30" cy="29" r="17" fill="rgba(255,255,255,0.92)" />
            <text x="30" y="34" textAnchor="middle" fontFamily="ui-monospace" fontSize="13" fontWeight="700" fill="rgba(16,18,24,0.95)">PM</text>
            <text x="58" y="24" fontFamily="ui-monospace" fontSize="11" letterSpacing="3" fill={STROKE_DIM}>CLIENT REVIEW</text>
            <text x="58" y="44" fontFamily="ui-monospace" fontSize="13" fontWeight="600" fill="rgba(255,255,255,0.96)">v12 approved — question on direction</text>
          </g>
        </g>
        <g className="esi-sm-rewind-ghost">
          <g transform="translate(220, 220) scale(0.55)">
            <IsoCar3D variant="merged" motion ghost versionLabel="v12" />
          </g>
        </g>
        <g className="esi-sm-rewind-core">
          <g transform="translate(480, 240) scale(0.85)">
            <IsoCar3D versionLabel="v06 · still here" />
          </g>
        </g>
      </svg>
    </SceneFrame>
  );
}

function ScenePmAsk() {
  return (
    <SceneFrame i={11}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g transform="translate(340, 200)">
          <text x="260" y="0" textAnchor="middle" fontFamily="ui-monospace" fontSize="13" letterSpacing="5" fill="rgba(255,255,255,0.92)">WHERE SHOULD THE TIMELINE OPEN?</text>
          <text x="260" y="28" textAnchor="middle" fontFamily="ui-monospace" fontSize="10" letterSpacing="3" fill={STROKE_DIM}>TAP BELOW · SCROLL WILL NOT ADVANCE</text>
        </g>
      </svg>
    </SceneFrame>
  );
}

function ScenePmOutcome() {
  return (
    <SceneFrame i={12}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg" preserveAspectRatio="xMidYMid meet">
        <g className="esi-sm-pm-restart">
          <rect x="60" y="100" width="1080" height="400" rx="18" fill="rgba(40,20,60,0.35)" stroke="rgba(255,180,255,0.4)" strokeWidth="1.5" />
          <text x="600" y="150" textAnchor="middle" fontFamily="ui-monospace" fontSize="14" letterSpacing="6" fill="rgba(255,220,255,0.95)">RESTART FROM v06</text>
          <text x="600" y="182" textAnchor="middle" fontFamily="ui-monospace" fontSize="10" letterSpacing="3" fill={STROKE_DIM}>v12 STAYS IN HISTORY · NEW LINE GROWS FROM THE ANCHOR</text>
          <g transform="translate(420, 220) scale(0.72)">
            <IsoCar3D versionLabel="v06 · anchor" accent />
          </g>
        </g>
        <g className="esi-sm-pm-continue">
          <rect x="60" y="100" width="1080" height="400" rx="18" fill="rgba(20,40,50,0.35)" stroke="rgba(180,255,220,0.45)" strokeWidth="1.5" />
          <text x="600" y="150" textAnchor="middle" fontFamily="ui-monospace" fontSize="14" letterSpacing="6" fill="rgba(200,255,235,0.95)">STAY ON v12</text>
          <text x="600" y="182" textAnchor="middle" fontFamily="ui-monospace" fontSize="10" letterSpacing="3" fill={STROKE_DIM}>OPEN A SIBLING BRANCH · v12 REMAINS THE SHIP LINE</text>
          <g transform="translate(280, 200) scale(0.55)">
            <IsoCar3D variant="merged" motion versionLabel="v12 · king" />
          </g>
          <g transform="translate(720, 240) scale(0.42)">
            <IsoCar3D variant="rebirth" versionLabel="v18 · sibling" />
          </g>
        </g>
      </svg>
    </SceneFrame>
  );
}

function SceneHero() {
  return (
    <SceneFrame i={13}>
      <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--hero" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <rect
          x="96"
          y="36"
          width="1008"
          height="528"
          rx="22"
          fill="rgba(10,12,18,0.72)"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1.2"
          className="esi-sm-hero-panel"
        />
        <g className="esi-sm-hero-car" transform="translate(200, 118) scale(0.88)">
          <IsoCar3D variant="merged" motion accent versionLabel="FIN · ONE SPINE" />
        </g>
        <text x="600" y="556" textAnchor="middle" className="esi-sm-hero-tag">
          TRACE → DRAFT → DIMENSION → SHIP — SAME FORM
        </text>
      </svg>
    </SceneFrame>
  );
}
