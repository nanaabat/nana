"use client";

import "@/app/landing-one-more-thing.css";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  OMT_LINES,
  OMT_PILL_SOUND_COPY,
  OMT_SPEAKER_LABEL,
  OMT_TITLE,
  OMT_TOOLS,
  ONE_MORE_THING_TRACK_VH,
  chainPath,
  chainValue,
  clamp01,
  omtFrame,
  omtCaption,
  omtGaze,
  omtToolWeight,
  seg,
  type OmtLine,
  type OmtSpeaker,
} from "@/lib/landing/one-more-thing";
import { useOmtSound } from "@/components/landing-aba/useOmtSound";

/** The pavilion, in a 1000 x 600 drawing space. Roof chain: flat, dip, drape. */
const ROOF = [
  "M 300 260 C 420 260 580 260 700 260",
  "M 300 240 C 420 330 580 330 700 240",
  "M 300 225 C 430 400 570 400 700 225",
] as const;
const COLUMN_TOP = [260, 278, 292] as const;
const ROOF_END = [260, 240, 225] as const;
const GROUND = "M 250 470 L 750 470";
const DIMENSION = "M 360 505 L 640 505 M 360 497 L 360 513 M 640 497 L 640 513";
const CABLES = "M 360 292 L 640 292 M 430 292 L 430 340 M 500 292 L 500 356 M 570 292 L 570 340 M 360 292 L 282 470 M 640 292 L 718 470";
const CANOPY = "M 300 225 C 430 400 570 400 700 225 L 700 235 C 570 412 430 412 300 235 Z";
const PEOPLE =
  "M 450 415 L 450 445 M 450 445 L 441 470 M 450 445 L 459 470 M 450 425 L 439 438 M 450 425 L 461 438 " +
  "M 565 415 L 565 445 M 565 445 L 556 470 M 565 445 L 574 470 M 565 425 L 554 438 M 565 425 L 576 438";

/** Rough marks: pencil talk over the drawing. */
const ROUGH = {
  stuckRing: "M 572 256 C 574 236 440 230 428 252 C 418 274 560 280 576 258",
  slope: "M 300 292 L 700 206 M 700 206 L 684 204 M 700 206 L 692 220",
  scratch: "M 420 280 L 450 246 L 480 267 L 510 233 L 540 254 L 570 220 L 600 241 L 630 207",
  dip: "M 300 242 C 420 338 580 338 700 242",
  parkedSlope: "M 110 176 L 200 156",
  drape: "M 300 227 C 430 406 570 406 700 227",
  folds: "M 452 340 L 458 382 M 500 356 L 500 398 M 548 340 L 542 382",
  fear: "M 540 360 C 540 340 460 340 458 358 C 456 378 540 382 544 362",
  cables: CABLES,
  timberRing: "M 870 414 C 870 400 770 398 766 412 C 762 428 866 432 874 416",
  fabricArrow: "M 500 214 L 500 280 M 500 280 L 493 268 M 500 280 L 507 268",
  fabricScratch: "M 436 196 L 456 210 L 476 194 L 496 210 L 516 194 L 536 210 L 558 196",
  timberUnderline: "M 764 428 C 800 432 840 430 872 426",
  whyDip: "M 130 300 C 160 336 200 336 230 300",
  nextIdea: "M 790 250 C 820 222 848 286 878 246 C 900 218 922 262 948 236",
} as const;

/** Simulation and analysis overlays. */
const SIM = {
  sag: "M 300 225 C 430 470 570 470 700 225",
  hot: "M 518 409 A 18 18 0 1 1 482 409 A 18 18 0 1 1 518 409",
  changed: "M 300 240 C 420 330 580 330 700 240 L 700 225 C 570 400 430 400 300 225 Z",
  steel: "M 810 384 L 918 384",
  timber: "M 810 414 L 852 414",
} as const;

const TL_Y = 558;
const BRANCH_Y = 586;
const MEMORY = {
  line: `M 360 ${TL_Y} L 560 ${TL_Y}`,
  branch: `M 450 ${TL_Y} C 475 ${TL_Y} 485 ${BRANCH_Y} 520 ${BRANCH_Y} L 590 ${BRANCH_Y}`,
  pin: `M 450 ${TL_Y - 5} L 450 ${TL_Y - 34}`,
  wireSketch: `M 200 372 C 200 480 330 548 444 ${TL_Y - 2}`,
  wireQuote: `M 800 262 C 800 470 580 548 456 ${TL_Y - 2}`,
} as const;

const FAB = {
  canopy: "M 300 145 C 430 320 570 320 700 145 L 700 155 C 570 332 430 332 300 155 Z",
  seams: "M 430 254 L 430 280 M 570 254 L 570 280",
  columns: "M 400 505 L 578 505 M 400 515 L 578 515 M 400 530 L 578 530 M 400 540 L 578 540",
} as const;

function columnsPath(top: number, timber: boolean) {
  if (!timber) return `M 360 470 L 360 ${top} M 640 470 L 640 ${top}`;
  return `M 355 470 L 355 ${top} M 365 470 L 365 ${top} M 635 470 L 635 ${top} M 645 470 L 645 ${top}`;
}

function grainPath(top: number) {
  let d = "";
  for (let y = 450; y > top + 12; y -= 34) d += `M 357 ${y} l 6 -12 M 637 ${y} l 6 -12 `;
  return d.trim();
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Latest line that rides the pill. */
function pillLineFor(index: number): OmtLine | null {
  for (let i = index; i >= 0; i--) if (OMT_LINES[i].placement === "pill") return OMT_LINES[i];
  return null;
}

function lineText(id: string) {
  return OMT_LINES.find((item) => item.id === id)?.text ?? "";
}

/**
 * "Oh, one more thing…" You and Doud talk one pavilion through CAD, simulation,
 * illustration, rendering, and fabrication. Rough pencil marks carry the talk; the
 * precise drawing only changes once you agree. Line drawing only.
 */
/** Phone camera: a portrait window on the active part of the roof, so the lines fill the screen. */
function phoneViewBox(x: number, y: number) {
  const w = 470;
  const h = 500;
  const vx = Math.min(1000 - w, Math.max(0, x - w * 0.48));
  const vy = Math.min(620 - h, Math.max(110, y - h * 0.42));
  return `${vx.toFixed(0)} ${vy.toFixed(0)} ${w} ${h}`;
}

export function LandingOneMoreThing({ className = "" }: { className?: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [phone, setPhone] = useState(false);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const scrollable = track.offsetHeight - window.innerHeight;
    if (scrollable <= 8) {
      setProgress(1);
      return;
    }
    setProgress(clamp01(-track.getBoundingClientRect().top / scrollable));
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setPhone(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [measure]);

  const f = omtFrame(progress);
  const gaze = omtGaze(progress);
  const sound = useOmtSound(f, progress);

  const scrollLine = f.wake > 0.5 ? pillLineFor(f.lineIndex) : null;
  const caption = omtCaption(sound.on, sound.heard, scrollLine);
  const pillLine = caption?.placement === "pill" ? caption : null;
  const statusCopy = sound.blocked
    ? OMT_PILL_SOUND_COPY.blocked
    : sound.muted
      ? OMT_PILL_SOUND_COPY.muted
      : OMT_PILL_SOUND_COPY.on;
  const pillLive = f.pill > 0.5;

  const top = chainValue(COLUMN_TOP, f.level);
  const roofEnd = chainValue(ROOF_END, f.level);
  const roof = chainPath(ROOF, f.level);
  const w = OMT_TOOLS.map((_, i) => omtToolWeight(f.toolT, i));
  const exploded = w[4] * (1 - f.assemble);
  const assembled = 1 - exploded;
  const failing = 1 - f.rewind;
  const playX = 380 + 70 * (f.agreeDip + f.agreeDrape - f.rewind + f.branch + f.timber);
  const playY = TL_Y + (BRANCH_Y - TL_Y) * f.branch;
  const memory = f.cadIn * (1 - f.render);
  const parked = f.agreeDip * (1 - f.render) * mix(0.55, 1, f.why);

  const vars = { "--omt-pill": f.pill } as CSSProperties;

  return (
    <section id="hey-doud" className={`esi-omt ${className}`.trim()} aria-labelledby="omt-title">
      <div ref={trackRef} className="esi-omt__track" style={{ height: `${ONE_MORE_THING_TRACK_VH}vh` }}>
        <div className="esi-omt__sticky" style={vars}>
          <h2 id="omt-title" className="sr-only">
            {OMT_TITLE}
          </h2>
          <ol className="sr-only">
            {OMT_LINES.map((item) => (
              <li key={item.id}>
                {OMT_SPEAKER_LABEL[item.speaker]}: {item.text}
              </li>
            ))}
          </ol>

          <div className="esi-omt__big" aria-hidden>
            <BigLine id="one-more" speaker="doud" t={f.oneMore} />
            <BigLine id="hey" speaker="you" t={f.hey} />
            <BigLine id="help" speaker="doud" t={f.help} />
          </div>

          <div className="esi-omt__frame">
          <ol className="esi-omt__tools" aria-hidden style={{ opacity: f.cadIn * f.pill }}>
            {OMT_TOOLS.map((name, i) => (
              <li key={name} style={{ opacity: 0.28 + 0.72 * w[i] }}>
                {name}
              </li>
            ))}
          </ol>
          <svg
            className="esi-omt__stage"
            viewBox={phone ? phoneViewBox(gaze.x, gaze.y) : "0 120 1000 480"}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden
          >
            <defs>
              <filter id="omt-rough" x="-5%" y="-5%" width="110%" height="110%">
                <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
                <feDisplacementMap in="SourceGraphic" scale="4" />
              </filter>
              <filter id="omt-soft" x="-20%" y="-60%" width="140%" height="220%">
                <feGaussianBlur stdDeviation="6" />
              </filter>
            </defs>

            {/* Rendering and illustration surfaces sit under the linework. */}
            <g style={{ opacity: w[3] * assembled }}>
              <ellipse cx={500} cy={474} rx={230} ry={10} className="esi-omt__shadow" filter="url(#omt-soft)" />
              <path d={CANOPY} className="esi-omt__fill is-underside" />
              <path d={`${columnsPath(top, true)}`} className="esi-omt__line is-thick is-muted" />
            </g>
            <g style={{ opacity: w[2] * assembled }}>
              <path d={CANOPY} className="esi-omt__fill is-tint" />
              <circle cx={450} cy={407} r={7} className="esi-omt__line is-thin" />
              <circle cx={565} cy={407} r={7} className="esi-omt__line is-thin" />
              <path d={PEOPLE} className="esi-omt__line is-thin" />
            </g>

            {/* The precise drawing. It changes only when you both agree. */}
            <g style={{ opacity: assembled }}>
              <Draw d={GROUND} t={f.cadIn} className="is-thin" />
              <g style={{ opacity: 1 - f.timber }}>
                <Draw d={columnsPath(top, false)} t={seg(f.cadIn, 0.2, 0.8)} />
              </g>
              <g style={{ opacity: f.timber }}>
                <path d={columnsPath(top, true)} className="esi-omt__line is-thin" />
                <path d={grainPath(top)} className="esi-omt__line is-thin is-muted" />
              </g>
              <Draw d={roof} t={seg(f.cadIn, 0.4, 1)} className={w[2] > 0.5 ? "is-thick" : ""} />
              <Draw d={CABLES} t={f.branch} className="is-thin" />
              <g className="esi-omt__nodes" style={{ opacity: seg(f.cadIn, 0.8, 1) * (1 - w[2] * 0.7) }}>
                {[
                  [360, top],
                  [640, top],
                  [360, 470],
                  [640, 470],
                  [300, roofEnd],
                  [700, roofEnd],
                ].map(([x, y]) => (
                  <circle key={`${x}-${y > 400 ? "b" : "t"}`} cx={x} cy={y} r={5.5} className="esi-omt__node" />
                ))}
              </g>
              <g style={{ opacity: w[0] * seg(f.cadIn, 0.6, 1) }}>
                <path d={DIMENSION} className="esi-omt__line is-thin is-muted" />
                <text x={500} y={526} textAnchor="middle" className="esi-omt__label is-muted is-small">
                  14 m
                </text>
              </g>
            </g>

            {/* CAD: stuck, a suggestion, a pushback, your version wins. */}
            <g style={{ opacity: f.stuckMarks * (1 - f.youDip) }}>
              <Rough d={ROUGH.stuckRing} t={f.stuckMarks} who="you" />
              <text x={350} y={244} className="esi-omt__note is-you">
                flat?
              </text>
            </g>
            <g style={{ opacity: f.doudSlope * (1 - f.agreeDip) * mix(1, 0.55, f.scratch) }}>
              <Rough d={ROUGH.slope} t={f.doudSlope} who="doud" />
              <text x={712} y={204} className="esi-omt__note is-doud">
                lift one side?
              </text>
            </g>
            <g style={{ opacity: 1 - f.agreeDip }}>
              <Rough d={ROUGH.scratch} t={f.scratch} who="you" bold />
              <Rough d={ROUGH.dip} t={f.youDip} who="you" />
              <text x={500} y={356} textAnchor="middle" className="esi-omt__note is-you" style={{ opacity: f.youDip }}>
                it should dip
              </text>
            </g>
            <g style={{ opacity: parked }}>
              <path d={ROUGH.parkedSlope} className="esi-omt__line is-thin is-accent is-dashed" />
              <text x={155} y={196} textAnchor="middle" className="esi-omt__label is-muted is-small">
                slope, kept
              </text>
              <text x={155} y={218} textAnchor="middle" className="esi-omt__label is-muted is-small" style={{ opacity: f.timber }}>
                thinner fabric, kept
              </text>
            </g>

            {/* Drape like fabric; the first curve stays. */}
            <g style={{ opacity: f.drapeSketch * (1 - f.agreeDrape) }}>
              <Rough d={ROUGH.drape} t={f.drapeSketch} who="you" />
              <Rough d={ROUGH.folds} t={seg(f.drapeSketch, 0.5, 1)} who="you" />
              <text x={712} y={300} className="esi-omt__note is-you">
                like fabric on a dress
              </text>
            </g>
            <g style={{ opacity: f.agreeDrape * failing * 0.75 }}>
              <path d={ROOF[1]} className="esi-omt__line is-thin is-muted is-dashed" />
              <text x={712} y={246} className="esi-omt__label is-muted is-small">
                first curve
              </text>
            </g>

            {/* Simulation: fear, failure, what changed, back, a new branch. */}
            <g style={{ opacity: f.fear * (1 - f.simRun) }}>
              <Rough d={ROUGH.fear} t={f.fear} who="you" />
              <text x={556} y={406} className="esi-omt__note is-you">
                stand up?
              </text>
            </g>
            <g style={{ opacity: f.simRun * (1 - f.whatChanged) * failing }}>
              <Draw d={SIM.sag} t={f.simRun} className="is-accent is-dashed-sim is-glow" />
            </g>
            <g style={{ opacity: f.fail * (1 - f.whatChanged) * failing }}>
              <Draw d={SIM.hot} t={f.fail} className="is-accent is-glow" />
              <text x={500} y={452} textAnchor="middle" className="esi-omt__label is-accent">
                fails: sags 180 mm
              </text>
            </g>
            <g style={{ opacity: f.whatChanged * failing }}>
              <path d={SIM.changed} className="esi-omt__changed" />
              <path d={ROOF[1]} className="esi-omt__line is-thin is-muted is-dashed" />
              <text x={500} y={444} textAnchor="middle" className="esi-omt__label is-accent">
                deeper drape, twice the load
              </text>
            </g>
            <g style={{ opacity: f.cableSketch * (1 - f.branch) }}>
              <Rough d={ROUGH.cables} t={f.cableSketch} who="doud" />
              <text x={660} y={282} className="esi-omt__note is-doud">
                cables?
              </text>
            </g>
            <text x={724} y={334} className="esi-omt__label is-accent" style={{ opacity: f.branch * (1 - f.carbon) }}>
              holds: sags 38 mm
            </text>

            {/* Analysis: embodied carbon, Doud's options, your pick. */}
            <g style={{ opacity: f.carbon * (1 - f.illus) }}>
              <text x={760} y={356} className="esi-omt__label is-muted is-small">
                embodied carbon
              </text>
              <text x={800} y={389} textAnchor="end" className="esi-omt__label is-small">
                steel
              </text>
              <Draw d={SIM.steel} t={f.carbon} className="is-accent is-bar" />
              <text x={926} y={389} className="esi-omt__label is-small">
                18 t
              </text>
              <text x={800} y={419} textAnchor="end" className="esi-omt__label is-small">
                timber
              </text>
              <Draw d={SIM.timber} t={f.carbon} className={f.timber > 0.5 ? "is-accent is-bar" : "is-bar"} />
              <text x={860} y={419} className="esi-omt__label is-small">
                7 t
              </text>
              <text x={760} y={452} className="esi-omt__label is-accent is-small" style={{ opacity: f.timber }}>
                now 7 t CO2e, was 18
              </text>
            </g>
            <g style={{ opacity: f.carbon * (1 - f.timber) }}>
              <Rough d={ROUGH.timberRing} t={f.carbon} who="doud" />
              <g style={{ opacity: mix(1, 0.5, f.timberSketch) }}>
                <Rough d={ROUGH.fabricArrow} t={f.carbon} who="doud" />
                <text x={500} y={204} textAnchor="middle" className="esi-omt__note is-doud">
                  thinner fabric?
                </text>
              </g>
              <Rough d={ROUGH.fabricScratch} t={f.timberSketch} who="you" bold />
              <Rough d={ROUGH.timberUnderline} t={f.timberSketch} who="you" bold />
            </g>

            {/* Illustration for the client: why the roof changed, and where. */}
            <g style={{ opacity: f.why * (1 - f.render) }}>
              <Rough d={ROUGH.whyDip} t={f.why} who="you" />
              <text x={180} y={356} textAnchor="middle" className="esi-omt__note is-you">
                it should dip
              </text>
              <text x={730} y={200} className="esi-omt__label">
                “That kills the look.”
              </text>
              <text x={730} y={222} className="esi-omt__label is-muted is-small">
                You, Tue 2:14 PM
              </text>
              <Draw d={MEMORY.wireSketch} t={seg(f.why, 0.3, 1)} className="is-thin is-muted is-dashed" />
              <Draw d={MEMORY.wireQuote} t={seg(f.why, 0.3, 1)} className="is-thin is-muted is-dashed" />
            </g>

            {/* Memory: every agreed change is a moment; nothing is replaced. */}
            <g style={{ opacity: memory }}>
              <path d={MEMORY.line} className="esi-omt__line is-thin is-muted" />
              <circle cx={380} cy={TL_Y} r={8} className="esi-omt__dot" />
              <circle cx={450} cy={TL_Y} r={8} className="esi-omt__dot" style={{ opacity: f.agreeDip }} />
              <circle cx={520} cy={TL_Y} r={8} className="esi-omt__dot" style={{ opacity: f.agreeDrape }} />
              <path
                d={`M 514 ${TL_Y - 14} l 12 -12 M 526 ${TL_Y - 14} l -12 -12`}
                className="esi-omt__line is-thin is-accent"
                style={{ opacity: f.fail }}
              />
              <Draw d={MEMORY.branch} t={f.branch} className="is-accent" />
              <circle cx={520} cy={BRANCH_Y} r={8} className="esi-omt__dot is-accent" style={{ opacity: seg(f.branch, 0.6, 1) }} />
              <circle cx={590} cy={BRANCH_Y} r={8} className="esi-omt__dot is-accent" style={{ opacity: f.timber }} />
              <circle cx={playX} cy={playY} r={16} className="esi-omt__playhead" />
              <g style={{ opacity: f.here }}>
                <Draw d={MEMORY.pin} t={f.here} className="is-accent" />
                <circle cx={450} cy={TL_Y - 40} r={9} className="esi-omt__dot is-accent" />
                <text x={464} y={TL_Y - 56} className="esi-omt__label is-accent">
                  here, Tue 2:14 PM
                </text>
              </g>
            </g>

            {/* Fabrication: the same drawing, cut into parts, then built. */}
            <g style={{ opacity: exploded }}>
              <path d={FAB.canopy} className="esi-omt__line is-cut" />
              <path d={FAB.seams} className="esi-omt__line is-thin is-accent" />
              <text x={372} y={206} className="esi-omt__label is-muted is-small">
                R1
              </text>
              <text x={492} y={250} className="esi-omt__label is-muted is-small">
                R2
              </text>
              <text x={612} y={206} className="esi-omt__label is-muted is-small">
                R3
              </text>
              <path d={FAB.columns} className="esi-omt__line is-cut" />
              <text x={592} y={514} className="esi-omt__label is-muted is-small">
                C1
              </text>
              <text x={592} y={539} className="esi-omt__label is-muted is-small">
                C2
              </text>
              <path d={GROUND} className="esi-omt__line is-thin is-muted" />
            </g>

            {/* The next idea starts where this one ends. */}
            <Rough d={ROUGH.nextIdea} t={f.nextIdea} who="you" />

            <g className="esi-omt__gaze" transform={`translate(${gaze.x.toFixed(1)} ${gaze.y.toFixed(1)})`} style={{ opacity: gaze.o }}>
              <circle r={16} className="esi-omt__gaze-ring" />
              <circle r={5.5} className="esi-omt__gaze-dot" />
            </g>
          </svg>
          </div>

          <p className="sr-only" aria-live="polite">
            {pillLine ? `${OMT_SPEAKER_LABEL[pillLine.speaker]}: ${pillLine.text}` : ""}
          </p>

          <div className="esi-omt__dock">
            <button
              type="button"
              className="esi-omt__pill"
              data-sound={sound.on ? "on" : "off"}
              data-awake={f.wake > 0.5 ? "1" : "0"}
              data-speaker={pillLine?.speaker ?? "doud"}
              data-speaking={sound.speaking ? "1" : "0"}
              aria-pressed={sound.on}
              aria-label={sound.on ? "Mute the conversation" : "Turn on the conversation"}
              aria-hidden={!pillLive}
              tabIndex={pillLive ? 0 : -1}
              style={{ pointerEvents: pillLive ? "auto" : "none" }}
              onClick={sound.toggle}
            >
              <span className="esi-omt__pill-copy" key={pillLine?.id ?? statusCopy} aria-hidden>
                {pillLine?.text ?? statusCopy}
              </span>
              <span className="esi-omt__pill-voice" aria-hidden>
                {sound.on ? (
                  <>
                    <span />
                    <span />
                    <span />
                  </>
                ) : (
                  <MutedIcon />
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function BigLine({ id, speaker, t }: { id: string; speaker: OmtSpeaker; t: number }) {
  return (
    <p
      className={`esi-omt__big-line is-${speaker}`}
      style={{ opacity: t, transform: `translateY(${((1 - t) * 14).toFixed(1)}px)` }}
    >
      <span className="esi-omt__who">{OMT_SPEAKER_LABEL[speaker]}</span>
      {lineText(id)}
    </p>
  );
}

/** Precise linework, drawn on by `t`. */
function Draw({ d, t, className = "" }: { d: string; t: number; className?: string }) {
  const v = clamp01(t);
  if (v <= 0) return null;
  const dashed = className.includes("is-dashed");
  const style: CSSProperties = dashed ? { opacity: v } : { strokeDasharray: 1, strokeDashoffset: 1 - v };
  return <path d={d} pathLength={dashed ? undefined : 1} className={`esi-omt__line ${className}`.trim()} style={style} />;
}

/** Pencil talk: wobbly, doubled, drawn on by `t`. Doud sketches in the signature color. */
function Rough({ d, t, who, bold = false }: { d: string; t: number; who: OmtSpeaker; bold?: boolean }) {
  const v = clamp01(t);
  if (v <= 0) return null;
  const style: CSSProperties = { strokeDasharray: 1, strokeDashoffset: 1 - v };
  const cls = `esi-omt__rough is-${who}${bold ? " is-bold" : ""}`;
  return (
    <g filter="url(#omt-rough)">
      <path d={d} pathLength={1} className={cls} style={style} />
      <path d={d} pathLength={1} className={`${cls} is-echo`} style={style} transform="translate(3.4 -2.2)" />
    </g>
  );
}

function MutedIcon() {
  return (
    <svg viewBox="0 0 24 24" className="esi-omt__pill-muted">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </svg>
  );
}