"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

type DrawPath = {
  id: string;
  d: string;
  delay: number;
  duration?: number;
  width?: number;
  opacity?: number;
  fill?: string;
  fillDelay?: number;
  dash?: boolean;
};

/** Original couture sketch — draws itself like ink on paper. */
const SKETCH_PATHS: DrawPath[] = [
  // 1 — croquis ghost (9-head fashion figure)
  { id: "croquis-head", d: "M 152 42 Q 162 32 172 42 Q 176 52 172 60 Q 162 66 152 60 Q 148 52 152 42", delay: 0, duration: 0.45, width: 0.65, opacity: 0.22 },
  { id: "croquis-spine", d: "M 162 60 Q 158 90 156 128", delay: 0.12, duration: 0.5, width: 0.5, opacity: 0.18 },
  { id: "croquis-leg-l", d: "M 154 210 Q 148 320 144 472", delay: 0.22, duration: 0.85, width: 0.48, opacity: 0.15 },
  { id: "croquis-leg-r", d: "M 170 210 Q 176 320 180 472", delay: 0.32, duration: 0.85, width: 0.48, opacity: 0.15 },

  // 2 — conical headpiece (couture)
  { id: "hat-outline", d: "M 122 62 Q 168 72 208 92 L 186 158 Q 162 150 132 138 Q 118 118 122 62 Z", delay: 0.5, duration: 1.15, width: 2.1 },
  { id: "hat-stripe-1", d: "M 132 68 L 142 148", delay: 0.85, duration: 0.32, width: 2.5, opacity: 0.88 },
  { id: "hat-stripe-2", d: "M 148 66 L 156 152", delay: 0.95, duration: 0.32, width: 2.2, opacity: 0.75 },
  { id: "hat-stripe-3", d: "M 164 72 L 168 154", delay: 1.05, duration: 0.32, width: 2.4, opacity: 0.82 },
  { id: "hat-stripe-4", d: "M 182 82 L 182 150", delay: 1.15, duration: 0.32, width: 2.0, opacity: 0.7 },
  { id: "hat-scribble", d: "M 198 86 Q 214 78 224 94 M 118 58 Q 108 52 102 64", delay: 1.28, duration: 0.45, width: 0.85, opacity: 0.32 },

  // 3 — face, neck, jewelry
  { id: "face", d: "M 152 82 Q 162 78 172 82 Q 174 92 170 98 Q 162 102 154 98 Q 150 92 152 82", delay: 1.35, duration: 0.5, width: 1.15 },
  { id: "neck", d: "M 158 98 Q 162 112 160 128", delay: 1.48, duration: 0.4, width: 0.9, opacity: 0.55 },
  { id: "ear-l", d: "M 148 88 L 140 104", delay: 1.55, duration: 0.28, width: 0.85 },
  { id: "ear-r", d: "M 176 88 L 184 104", delay: 1.6, duration: 0.28, width: 0.85 },

  // 4 — bandeau + shoulders
  { id: "bandeau", d: "M 136 142 Q 162 136 188 142 L 192 158 L 132 158 Z", delay: 1.72, duration: 0.6, width: 1.75, fill: "rgba(255,255,255,0.92)", fillDelay: 2.15 },
  { id: "shoulder-l", d: "M 132 148 Q 108 152 92 168", delay: 1.9, duration: 0.45, width: 1.1, opacity: 0.45 },

  // 5 — architectural wing hips
  { id: "wing-l", d: "M 112 172 Q 68 158 38 178 Q 48 192 78 202 L 112 212 Z", delay: 2.05, duration: 0.9, width: 2.05 },
  { id: "wing-r", d: "M 212 172 Q 256 158 286 178 Q 276 192 246 202 L 212 212 Z", delay: 2.3, duration: 0.9, width: 2.05 },
  { id: "waist-v", d: "M 144 172 L 162 152 L 180 172 L 162 218 Z", delay: 2.55, duration: 0.58, width: 1.65, fill: "#fff", fillDelay: 2.9 },

  // 6 — skirt shell
  { id: "skirt", d: "M 92 212 Q 72 268 68 340 Q 82 408 162 422 Q 242 408 256 340 Q 252 268 232 212 Z", delay: 2.8, duration: 1.25, width: 2.25 },

  // 7 — pinstripes
  ...Array.from({ length: 20 }, (_, i) => ({
    id: `stripe-${i}`,
    d: `M ${74 + i * 8.5} ${218} L ${68 + i * 8} ${416}`,
    delay: 3.25 + i * 0.075,
    duration: 0.42,
    width: 2.4,
    opacity: 0.88,
  })),

  // 8 — arms + gloves
  { id: "arm-l", d: "M 68 158 Q 48 182 42 218 Q 38 238 50 252", delay: 4.9, duration: 0.8, width: 1.85 },
  { id: "arm-r", d: "M 256 158 Q 276 180 282 208", delay: 5.1, duration: 0.58, width: 1.85 },
  { id: "glove-hatch", d: "M 44 218 L 48 248 M 40 226 L 46 254", delay: 5.25, duration: 0.35, width: 0.7, opacity: 0.35 },

  // 9 — drape scribbles
  { id: "hem-l", d: "M 82 400 Q 62 418 48 438", delay: 5.4, duration: 0.42, width: 0.8, opacity: 0.38 },
  { id: "hem-r", d: "M 242 398 Q 262 416 276 434", delay: 5.52, duration: 0.42, width: 0.8, opacity: 0.38 },
  { id: "hem-swish", d: "M 108 424 Q 162 440 216 422", delay: 5.62, duration: 0.48, width: 0.65, opacity: 0.28 },

  // 10 — heels + ground
  { id: "heel-l", d: "M 142 472 L 136 486", delay: 5.78, duration: 0.32, width: 1.55 },
  { id: "heel-r", d: "M 182 472 L 188 486", delay: 5.88, duration: 0.32, width: 1.55 },
  { id: "ground", d: "M 40 492 L 284 492", delay: 6.02, duration: 0.55, width: 0.7, opacity: 0.22 },
];

const SKETCH_FILLS = [
  { id: "skin-neck", d: "M 152 82 Q 162 78 172 82 L 178 108 Q 180 128 174 142 L 150 142 L 144 118 Q 142 100 152 82 Z", delay: 1.62, color: "rgba(210,165,130,0.3)" },
  { id: "skin-torso", d: "M 150 142 L 146 172 L 178 172 L 174 142 Z", delay: 1.82, color: "rgba(198,152,118,0.24)" },
  { id: "skirt-wash", d: "M 92 212 Q 72 268 68 340 Q 82 408 162 422 Q 242 408 256 340 Q 252 268 232 212 Z", delay: 3.05, color: "rgba(252,252,250,0.55)" },
];

const TOTAL_MS = 7800;
const HOLD_MS = 2800;

function DrawStroke({
  path,
  playing,
  reducedMotion,
  complete,
}: {
  path: DrawPath;
  playing: boolean;
  reducedMotion: boolean;
  complete: boolean;
}) {
  const done = reducedMotion || complete;
  const active = playing && !reducedMotion && !complete;
  const style = {
    "--fc-draw-delay": `${path.delay}s`,
    "--fc-draw-dur": `${path.duration ?? 0.6}s`,
    "--fc-stroke-w": path.width ?? 1.8,
    opacity: path.opacity ?? 1,
  } as CSSProperties;

  return (
    <g>
      <path
        d={path.d}
        pathLength={1}
        className={`esi-fc-draw-stroke${done ? " is-done" : active ? " is-active" : ""}`}
        style={style}
        fill="none"
        stroke="#1a1a1a"
      />
      {path.fill ? (
        <path
          d={path.d}
          className={`esi-fc-draw-fill${done ? " is-done" : active ? " is-active" : ""}`}
          style={
            {
              "--fc-fill-delay": `${path.fillDelay ?? path.delay + 0.3}s`,
              "--fc-fill-dur": "0.55s",
            } as CSSProperties
          }
          fill={path.fill}
          stroke="none"
        />
      ) : null}
    </g>
  );
}

function WashFill({
  fill,
  playing,
  reducedMotion,
  complete,
}: {
  fill: (typeof SKETCH_FILLS)[0];
  playing: boolean;
  reducedMotion: boolean;
  complete: boolean;
}) {
  const done = reducedMotion || complete;
  const active = playing && !reducedMotion && !complete;
  return (
    <path
      d={fill.d}
      fill={fill.color}
      className={`esi-fc-draw-wash${done ? " is-done" : active ? " is-active" : ""}`}
      style={
        {
          "--fc-fill-delay": `${fill.delay}s`,
          "--fc-fill-dur": "0.7s",
        } as CSSProperties
      }
    />
  );
}

export function FashionSketchDraw() {
  const rootRef = useRef<SVGSVGElement>(null);
  const [playing, setPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [complete, setComplete] = useState(false);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onMq);
    return () => mq.removeEventListener("change", onMq);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPlaying(true);
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setComplete(true);
          }
        }
      },
      { threshold: 0.35 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || reducedMotion) return;
    const hold = window.setTimeout(() => setComplete(true), TOTAL_MS);
    const restart = window.setTimeout(() => {
      setComplete(false);
      setCycle((c) => c + 1);
    }, TOTAL_MS + HOLD_MS);
    return () => {
      window.clearTimeout(hold);
      window.clearTimeout(restart);
    };
  }, [playing, reducedMotion, cycle]);

  return (
    <svg
      ref={rootRef}
      key={cycle}
      viewBox="0 0 320 520"
      className={`esi-fc-paper__art esi-fc-sketch-draw${playing && !complete ? " is-sketching" : ""}${complete ? " is-complete" : ""}`}
      aria-hidden
    >
      <defs>
        <clipPath id="esi-fc-skirt-clip">
          <path d="M 92 212 Q 72 268 68 340 Q 82 408 162 422 Q 242 408 256 340 Q 252 268 232 212 Z" />
        </clipPath>
      </defs>

      {/* Pencil tip — follows the active stroke */}
      {!reducedMotion && playing && !complete ? (
        <circle r="2.2" className="esi-fc-pencil-tip" fill="#1a1a1a" opacity={0.55} />
      ) : null}

      {SKETCH_FILLS.map((f) => (
        <WashFill key={f.id} fill={f} playing={playing} reducedMotion={reducedMotion} complete={complete} />
      ))}

      {SKETCH_PATHS.filter((p) => !p.id.startsWith("stripe-")).map((p) => (
        <DrawStroke key={p.id} path={p} playing={playing} reducedMotion={reducedMotion} complete={complete} />
      ))}

      <g clipPath="url(#esi-fc-skirt-clip)">
        {SKETCH_PATHS.filter((p) => p.id.startsWith("stripe-")).map((p) => (
          <DrawStroke key={p.id} path={p} playing={playing} reducedMotion={reducedMotion} complete={complete} />
        ))}
      </g>

      {/* Late ink splatter */}
      <g className="esi-fc-draw-splatter" opacity={0.35}>
        <circle cx="36" cy="240" r="1.4" fill="#1a1a1a" />
        <circle cx="284" cy="220" r="1.1" fill="#1a1a1a" />
        <path d="M 30 200 L 34 203" stroke="#1a1a1a" strokeWidth="0.7" />
      </g>
    </svg>
  );
}

