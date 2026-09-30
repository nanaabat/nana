/**
 * Storyboard for the landing scroll story. Every beat in SCROLL_STORY_BEATS maps to
 * one picture here, driven purely by scroll progress (0..1 through the beats).
 *
 * Inside a beat the title fades in first; the action runs in ACTION_WINDOW so it
 * happens while the line is readable and is finished before the next line arrives.
 *
 *  01 meet       Dial wakes at full size. Stamp "live".
 *  02 tools      CAD tile drops in, cursor opens it, thread links dial to tool. live, link, SYNC.
 *  03 line       Dial shrinks to the top. Pen draws a construction line, it trims to the ground line. v01.
 *  04 shape      Pen draws the roof arc over the ground line. v02.
 *  05 form       Pen closes the body (tail, arches, nose). v03.
 *  06 detail     Glass draws, then both wheels pop in. v04.
 *  07 track      Car dims, dial grows. Accent trail sweeps v01 to v04, each moment flashes,
 *                rail marks light in the same order. Stamp "saved", then v04.
 *  08 back       Dial turns backwards v04 to v02. Car un-draws newest first:
 *                wheels, glass, body. What was undone stays as a faint dashed ghost.
 *  09 there      Lands on v02 (ground line + roof). Landing pulse on the dial, rail "here" on v02.
 *  10 different  Dial shrinks. A branch arc leaves v02; pen draws a new shooting-brake body
 *                in accent while the old roof fades to the ghost. Stamp "fork", then v05.
 *  11 forward    Branch glass, then wheels. Accent ink settles to solid and the old roof and
 *                ghosts clear off the canvas (still kept on the dial and rail). Dial moves on to v06.
 */

import { SCROLL_STORY_BEATS, SCROLL_STORY_RAIL, SCROLL_STORY_VERSION_MARKS, clamp01, scrollStoryFrame, smoothstep } from "@/lib/landing/scroll-story";

export const ACTION_WINDOW = { start: 0.12, end: 0.72 } as const;

/** Main-ring moment where the story goes back to and branches from. */
export const STORY_RETURN_MOMENT = 2;
export const STORY_BUILD_MOMENTS = 4;

export type PenTarget = "construct" | "baseline" | "roof" | "body" | "glass" | "branch-body" | "branch-glass";

export type StoryboardSketch = {
  construct: number;
  constructO: number;
  baseline: number;
  roof: number;
  roofO: number;
  body: number;
  glass: number;
  wheel0: number;
  wheel1: number;
  ghost: number;
  branchBody: number;
  branchGlass: number;
  branchInk: number;
  dim: number;
};

export type StoryboardSpindle = {
  activeIdx: number;
  trailEndIdx: number;
  stamp: string;
  isLive: boolean;
  accentArc: number;
  activePhase: number;
  phaseLit: number;
  momentRot: number;
  accentTo: number;
  flashAt: number;
  branchFrom: number;
  branchTo: number;
  pulse: number;
};

export type StoryboardRailMark = { id: string; lit: number; here: number };

export type StoryboardState = {
  beatId: string;
  beatIndex: number;
  localT: number;
  segments: { act: number; wake: number; open: number; connect: number; draw: number; extrude: number };
  dialShrink: number;
  sketch: StoryboardSketch;
  pen: { target: PenTarget | null; t: number; o: number };
  spindle: StoryboardSpindle;
  rail: {
    mode: "dormant" | "connect" | "create";
    fill: number;
    link: number;
    cad: number;
    versions: number;
    marks: StoryboardRailMark[];
  };
  hud: { step: string; label: string };
};

const sub = (x: number, a: number, b: number) => clamp01((x - a) / Math.max(1e-6, b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const act = (raw: number) => smoothstep(ACTION_WINDOW.start, ACTION_WINDOW.end, raw);

export function versionLabel(n: number): string {
  return `v${String(Math.max(1, Math.round(n))).padStart(2, "0")}`;
}

/** Rail x for a main-line moment 0..4 (0 = CAD node). */
function railPosForMoment(m: number): number {
  const stops = [SCROLL_STORY_RAIL.cad, ...SCROLL_STORY_VERSION_MARKS.slice(0, STORY_BUILD_MOMENTS).map((v) => v.pos)];
  const i = Math.max(0, Math.min(stops.length - 1, Math.floor(m)));
  const next = Math.min(stops.length - 1, i + 1);
  return lerp(stops[i], stops[next], m - i);
}

/** Weight of each rail mark at a moment position (1 on the mark, fades to 0 one step away). */
function hereAt(pos: number, index: number): number {
  return clamp01(1 - Math.abs(pos - index));
}

export function storyboardState(progress: number): StoryboardState {
  const frame = scrollStoryFrame(progress);
  const ids = SCROLL_STORY_BEATS.map((b) => b.id);
  const beatId = frame.beat.id;

  const raw = (id: string) => {
    const i = ids.indexOf(id);
    if (i < 0 || i > frame.beatIndex) return 0;
    if (i < frame.beatIndex) return 1;
    return frame.localT;
  };

  const r = {
    meet: raw("meet"),
    tools: raw("tools"),
    line: raw("line"),
    track: raw("track"),
    different: raw("different"),
  };
  const a = {
    line: act(raw("line")),
    shape: act(raw("shape")),
    form: act(raw("form")),
    detail: act(raw("detail")),
    track: act(raw("track")),
    back: act(raw("back")),
    there: act(raw("there")),
    different: act(raw("different")),
    forward: act(raw("forward")),
  };

  /* Hero-to-CAD handoff pieces keep their existing choreography inputs. */
  const connect = sub(r.tools, 0.45, 1);
  const segments = {
    act: frame.p,
    wake: r.meet,
    open: sub(r.tools, 0, 0.55),
    connect,
    draw: sub(r.line, 0, 0.3),
    extrude: 0,
  };

  /* ── Car ─────────────────────────────────────────────────────────── */
  const wheelsBack = sub(a.back, 0, 0.3);
  const glassBack = sub(a.back, 0.25, 0.6);
  const bodyBack = sub(a.back, 0.55, 1);
  const construct = sub(a.line, 0, 0.5);

  const sketch: StoryboardSketch = {
    construct,
    constructO: clamp01(construct * 4) * (1 - sub(a.line, 0.6, 1)),
    baseline: sub(a.line, 0.4, 1),
    roof: a.shape,
    roofO: (1 - 0.8 * sub(a.different, 0, 0.45)) * (1 - sub(a.forward, 0.2, 0.9)),
    body: a.form * (1 - bodyBack),
    glass: sub(a.detail, 0, 0.5) * (1 - glassBack),
    wheel0: Math.max(sub(a.detail, 0.45, 0.75) * (1 - wheelsBack), sub(a.forward, 0.45, 0.75)),
    wheel1: Math.max(sub(a.detail, 0.6, 0.9) * (1 - wheelsBack), sub(a.forward, 0.6, 0.9)),
    ghost: sub(a.back, 0.55, 1) * (1 - sub(a.forward, 0.2, 0.9)),
    branchBody: sub(a.different, 0.12, 1),
    branchGlass: sub(a.forward, 0, 0.45),
    branchInk: sub(a.forward, 0.55, 1),
    dim: 1 - 0.6 * sub(r.track, 0.05, 0.25) * (1 - sub(r.track, 0.8, 1)),
  };

  /* ── Pen follows whatever stroke is being drawn in this beat ─────── */
  let pen: StoryboardState["pen"] = { target: null, t: 0, o: 0 };
  const penOn = (target: PenTarget, t: number) => {
    pen = { target, t, o: clamp01(Math.min(t, 1 - t) * 14) };
  };
  if (beatId === "line") {
    if (sketch.construct < 1) penOn("construct", sketch.construct);
    else penOn("baseline", sketch.baseline);
  } else if (beatId === "shape") penOn("roof", sketch.roof);
  else if (beatId === "form") penOn("body", sketch.body);
  else if (beatId === "detail" && sketch.glass < 1) penOn("glass", sketch.glass);
  else if (beatId === "different") penOn("branch-body", sketch.branchBody);
  else if (beatId === "forward" && sketch.branchGlass < 1) penOn("branch-glass", sketch.branchGlass);

  /* ── Time machine dial ───────────────────────────────────────────── */
  const built = a.line + a.shape + a.form + a.detail;
  const returnM = STORY_RETURN_MOMENT;
  let m = 0;
  let branchLen = 0;
  let accentTo = 0;
  let accentArc = 0;
  let flashAt = -1;
  let stamp = "live";
  let isLive = false;
  let pulse = 0;
  let hud = { step: "", label: "" };

  switch (beatId) {
    case "meet":
      stamp = "live";
      isLive = true;
      break;
    case "tools":
      stamp = connect < 0.22 ? "live" : connect < 0.65 ? "link" : "SYNC";
      isLive = connect < 0.18;
      break;
    case "line":
    case "shape":
    case "form":
    case "detail": {
      const build = {
        line: { act: a.line, label: "FIRST LINE" },
        shape: { act: a.shape, label: "SHAPE" },
        form: { act: a.form, label: "FORM" },
        detail: { act: a.detail, label: "WINDOWS + DETAIL" },
      }[beatId as "line" | "shape" | "form" | "detail"];
      m = built;
      stamp = built < 0.02 ? "SYNC" : versionLabel(Math.ceil(built - 0.02));
      pulse = sub(build.act, 0.82, 1);
      hud = { step: versionLabel(ids.indexOf(beatId) - 1), label: build.label };
      break;
    }
    case "track": {
      m = STORY_BUILD_MOMENTS;
      accentTo = STORY_BUILD_MOMENTS * a.track;
      accentArc = clamp01(a.track * 6);
      flashAt = a.track > 0 && a.track < 1 ? accentTo : -1;
      stamp = a.track > 0 && a.track < 1 ? "saved" : "v04";
      isLive = a.track > 0 && a.track < 1;
      hud = { step: "v01 to v04", label: "EVERY MOMENT SAVED" };
      break;
    }
    case "back":
      m = STORY_BUILD_MOMENTS - (STORY_BUILD_MOMENTS - returnM) * a.back;
      accentTo = m;
      accentArc = 1;
      stamp = versionLabel(m);
      hud = { step: versionLabel(m), label: "GOING BACK" };
      break;
    case "there":
      m = returnM;
      accentTo = returnM;
      accentArc = 1;
      stamp = versionLabel(returnM);
      pulse = sub(a.there, 0.05, 0.75);
      hud = { step: versionLabel(returnM), label: "RIGHT BACK TO THERE" };
      break;
    case "different":
      branchLen = a.different;
      m = returnM + branchLen;
      accentTo = returnM;
      accentArc = 1;
      stamp = a.different < 0.85 ? "fork" : "v05";
      pulse = sub(a.different, 0.82, 1);
      hud = { step: "FORK FROM v02", label: "NEW DIRECTION" };
      break;
    case "forward":
      branchLen = 1 + a.forward;
      m = returnM + branchLen;
      accentTo = returnM;
      accentArc = 1;
      stamp = a.forward < 0.1 ? "v05" : "v06";
      pulse = sub(a.forward, 0.82, 1);
      hud = { step: a.forward < 0.1 ? "v05" : "v06", label: "KEEP GOING" };
      break;
  }

  const onBranch = branchLen > 0.04;
  const phase = beatId === "forward" && a.forward > 0.5 ? 2 : m < 2.5 && !onBranch ? 0 : 1;
  const spindle: StoryboardSpindle = {
    activeIdx: onBranch ? -1 : Math.round(m),
    trailEndIdx: ids.indexOf(beatId) > ids.indexOf("detail") ? STORY_BUILD_MOMENTS : built,
    stamp,
    isLive,
    accentArc,
    activePhase: phase,
    phaseLit: phase,
    momentRot: -m * 30,
    accentTo,
    flashAt,
    branchFrom: returnM,
    branchTo: returnM + branchLen,
    pulse,
  };

  /* ── Dial size: small while drawing, big while it is the story ───── */
  const BIG = 0.68;
  let dialShrink = 1;
  if (beatId === "meet") dialShrink = 0;
  else if (beatId === "tools") dialShrink = smoothstep(0.05, 0.92, connect) * 0.6;
  else if (beatId === "line") dialShrink = 0.6 + 0.4 * sub(r.line, 0, 0.4);
  else if (beatId === "track") dialShrink = 1 - (1 - BIG) * sub(r.track, 0.02, 0.3);
  else if (beatId === "back" || beatId === "there") dialShrink = BIG;
  else if (beatId === "different") dialShrink = BIG + (1 - BIG) * sub(r.different, 0, 0.35);

  /* ── Bottom rail ─────────────────────────────────────────────────── */
  const marksPos = SCROLL_STORY_VERSION_MARKS.map((v) => v.pos);
  const litBy = [a.line, a.shape, a.form, a.detail, a.different, a.forward].map((x) => sub(x, 0.7, 1));
  let here = [0, 0, 0, 0, 0, 0];
  let fill = SCROLL_STORY_RAIL.chronicle * 0.45;
  let mode: StoryboardState["rail"]["mode"] = "create";

  if (beatId === "meet") mode = "dormant";
  else if (beatId === "tools") {
    mode = "connect";
    fill = SCROLL_STORY_RAIL.chronicle + (SCROLL_STORY_RAIL.cad - SCROLL_STORY_RAIL.chronicle) * connect;
  } else if (beatId === "track") {
    const sweep = a.track > 0 && a.track < 1 ? Math.max(1, accentTo) : STORY_BUILD_MOMENTS;
    here = here.map((_, i) => (i < STORY_BUILD_MOMENTS ? hereAt(sweep, i + 1) : 0));
    fill = railPosForMoment(STORY_BUILD_MOMENTS);
  } else if (beatId === "different") {
    here[returnM - 1] = 1 - a.different;
    here[4] = a.different;
    fill = lerp(marksPos[returnM - 1], marksPos[4], a.different);
  } else if (beatId === "forward") {
    here[4] = 1 - a.forward;
    here[5] = a.forward;
    fill = lerp(marksPos[4], marksPos[5], a.forward);
  } else {
    here = here.map((_, i) => (i < STORY_BUILD_MOMENTS ? hereAt(m, i + 1) : 0));
    fill = railPosForMoment(m);
  }

  const toolsDone = ids.indexOf(beatId) > ids.indexOf("tools");
  const rail: StoryboardState["rail"] = {
    mode,
    fill,
    link: toolsDone ? 1 : beatId === "tools" ? connect : 0,
    cad: toolsDone ? 1 : beatId === "tools" ? connect : 0,
    versions: sub(r.line, 0, 0.25),
    marks: SCROLL_STORY_VERSION_MARKS.map((v, i) => ({ id: v.id, lit: litBy[i], here: here[i] })),
  };

  return {
    beatId,
    beatIndex: frame.beatIndex,
    localT: frame.localT,
    segments,
    dialShrink,
    sketch,
    pen,
    spindle,
    rail,
    hud,
  };
}
