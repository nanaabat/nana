"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

type Way = "old" | "doud";

/** Same coordinate space as the pavilion drawing. Stroke stays 6.4 / 4. */
const VB = "210 120 580 420";

type Picture = "flat" | "sketch" | "dip" | "lift" | "span" | "layout" | "resolved";

const DOUD_STATES: readonly { id: string; file: string; note: string; picture: Picture }[] = [
  { id: "sketch", file: "roof sketch", note: "a sketch", picture: "sketch" },
  { id: "dip", file: "roof.ai", note: "it should dip", picture: "dip" },
  { id: "lift", file: "roof.png", note: "lift one side?", picture: "lift" },
  { id: "span", file: "roof.stp", note: "14 m", picture: "span" },
  { id: "resolved", file: "roofinal.3dm", note: "the roof", picture: "resolved" },
];

const OLD_FILES: readonly { name: string; picture: Picture; x: number; y: number; rot: number }[] = [
  { name: "roof.3dm", picture: "flat", x: 22, y: 20, rot: -7 },
  { name: "roof sketch", picture: "sketch", x: 76, y: 16, rot: 6 },
  { name: "roof.ai", picture: "dip", x: 20, y: 48, rot: 4 },
  { name: "roof.png", picture: "lift", x: 78, y: 46, rot: -5 },
  { name: "roof.stp", picture: "span", x: 18, y: 76, rot: -4 },
  { name: "roof.indd", picture: "layout", x: 80, y: 74, rot: 7 },
  { name: "roofinal.3dm", picture: "resolved", x: 50, y: 58, rot: 2 },
];

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

function RoofArt({ picture, label }: { picture: Picture; label: string }) {
  return (
    <svg viewBox={VB} className="esi-buddy__art" role="img" aria-label={label}>
      {picture === "flat" ? <FlatRoof /> : null}
      {picture === "sketch" ? <SketchRoof /> : null}
      {picture === "dip" ? <DipRoof /> : null}
      {picture === "lift" ? <LiftRoof /> : null}
      {picture === "span" ? <SpanRoof /> : null}
      {picture === "layout" ? <LayoutRoof /> : null}
      {picture === "resolved" ? <ResolvedRoof /> : null}
    </svg>
  );
}

function Nodes({ points }: { points: readonly (readonly [number, number])[] }) {
  return (
    <g>
      {points.map(([x, y]) => (
        <circle key={`${x}-${y}`} className="esi-buddy__node" cx={x} cy={y} r={7} />
      ))}
    </g>
  );
}

/** Early model. A flat beam. No horns, no sag. */
function FlatRoof() {
  return (
    <g>
      <path className="esi-buddy__stroke is-thin" d="M250 470 H750" />
      <path className="esi-buddy__stroke" d="M390 470 V250 M610 470 V250 M390 250 H610" />
      <Nodes points={[[390, 250], [610, 250], [390, 470], [610, 470]]} />
    </g>
  );
}

/** Pencil. The idea, not the finished lines. */
function SketchRoof() {
  return (
    <g>
      <path className="esi-buddy__stroke is-thin" d="M255 468 C340 478 620 458 748 472" />
      <path className="esi-buddy__stroke" d="M392 466 C386 390 398 310 384 258" />
      <path className="esi-buddy__stroke" d="M612 472 C620 400 600 320 618 264" />
      <path className="esi-buddy__stroke" d="M384 258 C460 274 540 242 618 264" />
      <path className="esi-buddy__stroke" d="M388 292 C460 400 540 372 614 300" />
      <path className="esi-buddy__stroke" d="M384 258 C340 200 292 168 258 156" />
      <path className="esi-buddy__stroke is-thin" d="M286 468 L392 270" />
    </g>
  );
}

function DipRoof() {
  return (
    <g>
      <path className="esi-buddy__stroke is-thin" d="M250 470 H750" />
      <path className="esi-buddy__stroke" d="M280 470 L390 250 M720 470 L610 250" />
      <path className="esi-buddy__stroke" d="M390 470 V250 M610 470 V250 M390 250 H610" />
      <path className="esi-buddy__stroke" d="M390 268 C450 460 550 460 610 268" />
      <path className="esi-buddy__stroke is-thin" d="M445 250 V390 M500 250 V430 M555 250 V390" />
      <text className="esi-buddy__note" x="500" y="200" textAnchor="middle">
        it should dip
      </text>
    </g>
  );
}

function LiftRoof() {
  return (
    <g>
      <path className="esi-buddy__stroke is-thin" d="M250 470 H750" />
      <path className="esi-buddy__stroke" d="M300 470 L360 200 M730 470 L640 300" />
      <path className="esi-buddy__stroke" d="M360 470 V200 M640 470 V300 M360 200 L640 300" />
      <path className="esi-buddy__stroke" d="M360 200 C310 120 270 100 240 96" />
      <path className="esi-buddy__stroke" d="M640 300 C680 250 710 230 742 224" />
      <path className="esi-buddy__stroke" d="M370 230 C470 360 560 340 630 310" />
      <Nodes points={[[240, 96], [360, 200], [640, 300]]} />
      <text className="esi-buddy__note" x="250" y="180">
        lift one side?
      </text>
    </g>
  );
}

function SpanRoof() {
  return (
    <g>
      <ResolvedRoof />
      <path className="esi-buddy__stroke is-thin" d="M390 498 H610 M390 486 V510 M610 486 V510" />
      <text className="esi-buddy__note" x="500" y="532" textAnchor="middle">
        14 m
      </text>
    </g>
  );
}

function LayoutRoof() {
  return (
    <g>
      <path className="esi-buddy__stroke is-thin" d="M240 145 H760 V520 H240 Z" />
      <path className="esi-buddy__stroke is-thin" d="M240 145 V168 M240 145 H268 M760 145 V168 M760 145 H732 M240 520 V497 M240 520 H268 M760 520 V497 M760 520 H732" />
      <g transform="translate(40 20) scale(0.9)">
        <ResolvedRoof />
      </g>
    </g>
  );
}

/** The pavilion. Horns, sag, hangers, braces. No squiggle. */
function ResolvedRoof() {
  return (
    <g>
      <path className="esi-buddy__stroke is-thin" d="M250 470 H750" />
      <path className="esi-buddy__stroke" d="M280 470 L390 250 M720 470 L610 250" />
      <path className="esi-buddy__stroke" d="M390 470 V250 M610 470 V250" />
      <path className="esi-buddy__stroke is-thin" d="M382 290 l16 24 -16 24 16 24 -16 24 16 24 -16 22 M618 290 l-16 24 16 24 -16 24 16 24 -16 24 16 22" />
      <path className="esi-buddy__stroke" d="M390 250 H610" />
      <path className="esi-buddy__stroke" d="M390 278 C470 392 530 392 610 278" />
      <path className="esi-buddy__stroke is-thin" d="M434 250 V332 M478 250 V368 M522 250 V368 M566 250 V332" />
      <path className="esi-buddy__stroke" d="M390 250 C350 186 300 156 262 146 M610 250 C650 186 700 156 738 146" />
      <Nodes
        points={[
          [262, 146],
          [738, 146],
          [390, 250],
          [610, 250],
          [390, 470],
          [610, 470],
        ]}
      />
    </g>
  );
}

/**
 * Old way scatters each file. Doud way is one timeline and one file line.
 * Scroll changes which moment is on the stage. Doud way is the default.
 */
export function LandingCompareWays() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [way, setWay] = useState<Way>("doud");
  const [index, setIndex] = useState(0);
  const [reduce, setReduce] = useState(false);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const render = () => {
      frame = 0;
      const still = media.matches;
      setReduce(still);
      if (still) return;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const progress = clamp(-rect.top / scrollable);
      const count = way === "doud" ? DOUD_STATES.length : OLD_FILES.length;
      const next = Math.min(count - 1, Math.floor(progress * count));
      setIndex((current) => (current === next ? current : next));
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    render();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    media.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      media.removeEventListener("change", schedule);
    };
  }, [way]);

  const doud = DOUD_STATES[Math.min(index, DOUD_STATES.length - 1)];
  const old = OLD_FILES[Math.min(index, OLD_FILES.length - 1)];

  return (
    <section className={`esi-buddy${reduce ? " is-still" : ""}`} aria-labelledby="buddy-title">
      <div ref={trackRef} className="esi-buddy__track">
        <div className="esi-buddy__sticky">
          <p className="esi-buddy__eyebrow">YOUR MAKING BUDDY.</p>
          <h2 id="buddy-title" className="esi-buddy__title">
            Old way. Doud way.
          </h2>
          <p className="esi-buddy__sub">Same tools. A different way to make.</p>
          <div className="esi-buddy__toggle" role="radiogroup" aria-label="Way of making">
            <button
              type="button"
              className="esi-buddy__choice"
              role="radio"
              aria-checked={way === "old"}
              onClick={() => setWay("old")}
            >
              Old way
            </button>
            <span className="esi-buddy__bar" aria-hidden />
            <button
              type="button"
              className="esi-buddy__choice"
              role="radio"
              aria-checked={way === "doud"}
              onClick={() => setWay("doud")}
            >
              Doud way
            </button>
          </div>

          {reduce ? (
            way === "doud" ? (
              <div className="esi-buddy__stack">
                {DOUD_STATES.map((state) => (
                  <figure key={state.id} className="esi-buddy__plate">
                    <RoofArt picture={state.picture} label={`${state.note}. ${state.file}`} />
                    <figcaption>{state.note}</figcaption>
                  </figure>
                ))}
                <ol className="esi-buddy__timeline">
                  {DOUD_STATES.map((state) => (
                    <li key={state.id}>{state.note}</li>
                  ))}
                </ol>
                <p className="esi-buddy__files">
                  {DOUD_STATES.map((state) => (
                    <span key={state.id}>{state.file}</span>
                  ))}
                </p>
              </div>
            ) : (
              <div className="esi-buddy__stack">
                {OLD_FILES.map((file) => (
                  <figure key={file.name} className="esi-buddy__plate">
                    <RoofArt picture={file.picture} label={file.name} />
                    <figcaption>{file.name}</figcaption>
                  </figure>
                ))}
              </div>
            )
          ) : way === "doud" ? (
            <div className="esi-buddy__live">
              <div className="esi-buddy__stage">
                <video
                  className="esi-buddy__film"
                  src="/doud-clips/doud-mascot-pearl-matte.mp4"
                  autoPlay
                  muted
                  loop
                  playsInline
                  aria-label="Doud mascot, pearl and matte"
                />
                <p className="esi-buddy__caption">Doud, in pearl and matte.</p>
              </div>
              <div className="esi-buddy__stage">
                <video
                  className="esi-buddy__film"
                  src="/doud-clips/doud-freecad-sketch-on-chair.mp4"
                  controls
                  playsInline
                  preload="metadata"
                  aria-label="Doud drawing on a chair in FreeCAD"
                />
                <p className="esi-buddy__caption">Doud draws on the chair in FreeCAD.</p>
              </div>
              <div className="esi-buddy__stage">
                <video
                  className="esi-buddy__film"
                  src="/doud-clips/doud-hey-doud-inkscape-to-blender.mp4"
                  controls
                  playsInline
                  preload="metadata"
                  aria-label="Hey Doud, from Inkscape to Blender"
                />
                <p className="esi-buddy__caption">Hey Doud in Inkscape, then Build it in Blender.</p>
              </div>
              <ol className="esi-buddy__timeline" aria-label="One timeline">
                {DOUD_STATES.map((state, i) => (
                  <li key={state.id} aria-current={i === index ? "step" : undefined}>
                    {state.note}
                  </li>
                ))}
              </ol>
              <p className="esi-buddy__files" aria-label="One file line">
                {DOUD_STATES.map((state, i) => (
                  <span key={state.id} className={i === index ? "is-on" : undefined}>
                    {state.file}
                  </span>
                ))}
              </p>
            </div>
          ) : (
            <div className="esi-buddy__scatter" aria-label="Separate files">
              {OLD_FILES.map((file, i) => (
                <figure
                  key={file.name}
                  className={`esi-buddy__file${i === index ? " is-now" : ""}`}
                  style={
                    {
                      "--x": file.x,
                      "--y": file.y,
                      "--rot": file.rot,
                    } as CSSProperties
                  }
                >
                  <RoofArt picture={file.picture} label={file.name} />
                  <figcaption>{file.name}</figcaption>
                </figure>
              ))}
            </div>
          )}

          <p className="esi-buddy__close">
            <span>Your tools stay.</span>
            <span>Doud comes along.</span>
          </p>
        </div>
      </div>
    </section>
  );
}
