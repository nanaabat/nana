"use client";

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

type Mode = "old" | "doud";
type Version = 0 | 1 | 2;

const STAGES = [
  {
    id: "create",
    label: "Create",
    old: "Open Rhino and begin modeling a chair.",
    doud: "Open Rhino and create the same chair with Doud alongside you.",
  },
  {
    id: "change",
    label: "Change",
    old: "Save each step as its own file: chair_v1.3dm, chair_v2.3dm, chair_final.3dm.",
    doud: "Move from v1 to v2 to v3. Each version stays. Nothing is overwritten.",
  },
  {
    id: "switch",
    label: "Switch",
    old: "Open Illustrator and manually export, import, or reconstruct.",
    doud: "Open Illustrator. Doud brings the design information and history forward.",
  },
  {
    id: "make",
    label: "Make",
    old: "Gather and organize files for CNC routing or 3D printing.",
    doud: "Continue into fabrication preparation with the design information still accessible.",
  },
] as const;

const FILES = [
  { name: "chair_v1.3dm", version: 0 },
  { name: "chair_v2.3dm", version: 1 },
  { name: "chair_final.3dm", version: 2 },
] as const;

type Pt = { x: number; y: number };

function chairGeom(version: Version) {
  const height = version === 0 ? 108 : version === 1 ? 150 : 188;
  const seat: Pt[] = [
    { x: 228, y: 272 },
    { x: 452, y: 214 },
    { x: 546 + (version === 2 ? 16 : 0), y: 292 + (version === 2 ? 4 : 0) },
    { x: 322, y: 350 },
  ];
  const up = { x: -0.2, y: -1 };
  const rearL = seat[3];
  const rearR = seat[2];
  const topL = { x: rearL.x + up.x * height, y: rearL.y + up.y * height };
  const topR = { x: rearR.x + up.x * height, y: rearR.y + up.y * height };
  const crown = version === 2 ? 26 : 0;
  const mid = { x: (topL.x + topR.x) / 2, y: (topL.y + topR.y) / 2 - crown };
  const slatCount = version === 0 ? 2 : version === 2 ? 4 : 3;
  const slats = Array.from({ length: slatCount }, (_, index) => {
    const t = (index + 1) / (slatCount + 1);
    return {
      a: { x: rearL.x + (topL.x - rearL.x) * t, y: rearL.y + (topL.y - rearL.y) * t },
      b: { x: rearR.x + (topR.x - rearR.x) * t, y: rearR.y + (topR.y - rearR.y) * t },
    };
  });
  const legs: [Pt, Pt][] = [
    [seat[0], { x: seat[0].x - 14, y: seat[0].y + 158 }],
    [seat[1], { x: seat[1].x + 16, y: seat[1].y + 152 }],
    [seat[2], { x: seat[2].x + 12, y: seat[2].y + 146 }],
    [seat[3], { x: seat[3].x - 16, y: seat[3].y + 150 }],
  ];
  return { seat, topL, topR, mid, slats, legs, rearL, rearR };
}

function poly(points: Pt[]) {
  return points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ") + " Z";
}

function line(a: Pt, b: Pt) {
  return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
}

function part(draw: number, start: number, end: number) {
  const span = Math.max(0, Math.min(1, (draw - start) / (end - start)));
  return { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - span };
}

function ChairField({
  version,
  stage,
  draw,
  maskId,
}: {
  version: Version;
  stage: number;
  draw: number;
  maskId: string;
}) {
  const geom = chairGeom(version);
  const shown = stage === 0 ? draw : 1;
  const frame = part(shown, 0, 0.28);
  const seat = part(shown, 0.22, 0.5);
  const back = part(shown, 0.46, 0.78);
  const legs = part(shown, 0.72, 1);
  const rail =
    version === 2
      ? `M ${geom.topL.x} ${geom.topL.y} Q ${geom.mid.x} ${geom.mid.y} ${geom.topR.x} ${geom.topR.y}`
      : line(geom.topL, geom.topR);
  const technical = stage === 2;
  const layers = stage === 3;
  const seatPath = poly(geom.seat);
  const backPath = poly([geom.rearL, geom.rearR, geom.topR, geom.topL]);

  return (
    <svg className="esi-buddy__chair" viewBox="0 0 720 520" role="img" aria-label="Line drawing of a chair">
      {stage < 2 ? (
        <g className="esi-buddy__grid" aria-hidden="true">
          {Array.from({ length: 9 }, (_, index) => (
            <line key={`h${index}`} x1="48" x2="672" y1={70 + index * 46} y2={70 + index * 46} />
          ))}
          {Array.from({ length: 11 }, (_, index) => (
            <line key={`v${index}`} y1="48" y2="472" x1={60 + index * 60} x2={60 + index * 60} />
          ))}
        </g>
      ) : null}
      {layers ? (
        <g mask={`url(#${maskId})`} className="esi-buddy__layers" aria-hidden="true">
          {Array.from({ length: 28 }, (_, index) => (
            <line key={index} x1="80" x2="660" y1={96 + index * 12} y2={96 + index * 12} />
          ))}
        </g>
      ) : null}
      <mask id={maskId}>
        <rect width="720" height="520" fill="black" />
        <path d={seatPath} fill="white" />
        <path d={backPath} fill="white" />
      </mask>
      <g fill="none" stroke="currentColor" strokeWidth={technical ? 1.35 : 1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d={seatPath} {...frame} />
        <path d={line(geom.seat[0], geom.seat[2])} {...seat} />
        <path d={line(geom.seat[1], geom.seat[3])} {...seat} />
        <path d={line(geom.rearL, geom.topL)} {...back} />
        <path d={line(geom.rearR, geom.topR)} {...back} />
        <path d={rail} {...back} />
        {geom.slats.map((slat, index) => (
          <path key={index} d={line(slat.a, slat.b)} {...back} />
        ))}
        {geom.legs.map(([from, to], index) => (
          <path key={index} d={line(from, to)} {...legs} />
        ))}
        <path d={line(geom.legs[0][1], geom.legs[3][1])} {...legs} />
        <path d={line(geom.legs[1][1], geom.legs[2][1])} {...legs} />
      </g>
      {technical ? (
        <g className="esi-buddy__dims" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true">
          <path d="M 180 430 H 620" strokeDasharray="3 4" />
          <path d="M 228 272 V 430" />
          <path d="M 548 292 V 430" />
        </g>
      ) : null}
    </svg>
  );
}

/**
 * Old way / Doud way. One chair, four stages, same moment in either mode.
 */
export function LandingCompareWays() {
  const sectionRef = useRef<HTMLElement>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const fadeTimer = useRef(0);
  const drawRef = useRef(0);
  const maskId = `buddy-chair-${useId().replace(/:/g, "")}`;
  const [mode, setMode] = useState<Mode>("doud");
  const [stage, setStage] = useState(0);
  const [version, setVersion] = useState<Version>(0);
  const [draw, setDraw] = useState(0);
  const [inView, setInView] = useState(true);
  const [reduce, setReduce] = useState(false);
  const [playId, setPlayId] = useState(0);
  const [fading, setFading] = useState(false);
  const current = STAGES[stage];
  const sentence = mode === "doud" ? current.doud : current.old;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduce(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (stage !== 0) {
      drawRef.current = 1;
      setDraw(1);
      return;
    }
    if (reduce) {
      drawRef.current = 1;
      setDraw(1);
      return;
    }
    drawRef.current = 0;
    setDraw(0);
  }, [stage, playId, reduce]);

  useEffect(() => {
    if (reduce || stage !== 0 || !inView || drawRef.current >= 1) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      drawRef.current = Math.min(1, drawRef.current + (now - last) / 1700);
      last = now;
      setDraw(drawRef.current);
      if (drawRef.current < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [stage, inView, reduce, playId]);

  const commit = (apply: () => void) => {
    if (reduce) {
      apply();
      return;
    }
    window.clearTimeout(fadeTimer.current);
    setFading(true);
    fadeTimer.current = window.setTimeout(() => {
      apply();
      setFading(false);
    }, 160);
  };

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(STAGES.length - 1, next));
    if (clamped === stage) return;
    commit(() => setStage(clamped));
  };

  const replay = () => {
    commit(() => {
      setStage(0);
      setPlayId((value) => value + 1);
    });
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    swipeRef.current = { x: event.clientX, y: event.clientY };
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    if (dx < 0) go(stage + 1);
    else go(stage - 1);
  };

  const appLabel = stage === 0 ? "Rhino" : stage === 2 ? "Illustrator" : stage === 3 ? "Print layers" : "History";

  return (
    <section ref={sectionRef} className="esi-buddy" id="compare" aria-labelledby="esi-buddy-title">
      <div className="esi-buddy__wrap">
        <p className="esi-buddy__eyebrow">Your making buddy.</p>
        <h2 id="esi-buddy-title" className="esi-buddy__title">
          Old way. Doud way.
        </h2>
        <p className="esi-buddy__sub">Same tools. A different way to make.</p>

        <div
          className="esi-buddy__toggle"
          role="radiogroup"
          aria-label="Way of making"
          onKeyDown={(event) => {
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
            event.preventDefault();
            const next = event.key === "ArrowRight" ? "doud" : "old";
            if (next !== mode) commit(() => setMode(next));
          }}
        >
          {(["old", "doud"] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={mode === item}
              className="esi-buddy__choice"
              onClick={() => {
                if (item !== mode) commit(() => setMode(item));
              }}
            >
              {item === "old" ? "Old way" : "Doud way"}
            </button>
          ))}
        </div>

        <div
          className={`esi-buddy__canvas${fading ? " is-fading" : ""}`}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            swipeRef.current = null;
          }}
        >
          <div className="esi-buddy__apps" aria-hidden="true">
            <span>{appLabel}</span>
            {mode === "doud" ? <span>Doud</span> : null}
          </div>
          <ChairField version={version} stage={stage} draw={draw} maskId={maskId} />
          {stage === 1 && mode === "doud" ? (
            <div className="esi-buddy__chips" role="radiogroup" aria-label="Preserved versions">
              {([0, 1, 2] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={version === item}
                  className="esi-buddy__chip"
                  onClick={() => setVersion(item)}
                >
                  v{item + 1}
                </button>
              ))}
            </div>
          ) : null}
          {stage === 1 && mode === "old" ? (
            <div className="esi-buddy__files" role="radiogroup" aria-label="Saved chair files">
              {FILES.map((file) => (
                <button
                  key={file.name}
                  type="button"
                  role="radio"
                  aria-checked={version === file.version}
                  className="esi-buddy__file"
                  onClick={() => setVersion(file.version)}
                >
                  {file.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <p className="esi-buddy__lead" aria-live="polite">
          <span className="esi-buddy__lead-kicker">
            {mode === "doud" ? "Doud way" : "Old way"}. {current.label}
          </span>
          <span>{sentence}</span>
        </p>

        <div className="esi-buddy__stages" role="tablist" aria-label="Making stages">
          {STAGES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`esi-buddy-tab-${item.id}`}
              aria-selected={stage === index}
              aria-controls="esi-buddy-panel"
              className="esi-buddy__stage"
              onClick={() => go(index)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                event.preventDefault();
                const next = event.key === "ArrowRight" ? Math.min(STAGES.length - 1, index + 1) : Math.max(0, index - 1);
                go(next);
                document.getElementById(`esi-buddy-tab-${STAGES[next].id}`)?.focus();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="esi-buddy__nav" id="esi-buddy-panel">
          <button type="button" className="esi-buddy__step" onClick={() => go(stage - 1)} disabled={stage === 0}>
            Back
          </button>
          {stage === STAGES.length - 1 ? (
            <button type="button" className="esi-buddy__step" onClick={replay}>
              Replay
            </button>
          ) : (
            <button type="button" className="esi-buddy__step" onClick={() => go(stage + 1)}>
              Next
            </button>
          )}
        </div>

        <p className="esi-buddy__close">
          <span>Your tools stay.</span>
          <span>Doud comes along.</span>
        </p>
      </div>
    </section>
  );
}
