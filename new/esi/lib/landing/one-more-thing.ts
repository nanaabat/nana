/**
 * "Oh, one more thing…" between Whatcha douding and the scroll note.
 * Pure timeline: scroll progress in, beat values out. The story is a conversation
 * between You and Doud about one pavilion. Rough pencil marks land on the precise
 * drawing while you talk; the precise drawing only changes once you agree.
 */

export type OmtSpeaker = "doud" | "you";

/** `big` lines take the center of the stage; `pill` lines ride the Doud pill. */
export type OmtPlacement = "big" | "pill";

/** Per-line delivery for the voice: rate and volume in percent, pitch in Hz. */
export type OmtProsody = { rate: number; pitch: number; volume: number };

export type OmtLine = {
  id: string;
  /** On-screen copy. */
  text: string;
  /**
   * What the voice says. Same words as `text`, punctuated for delivery (ellipses for
   * hesitation, exclamation for shock), and Doud spelled the way it sounds ("dude").
   */
  spoken: string;
  speaker: OmtSpeaker;
  placement: OmtPlacement;
  /** Scroll progress where the line starts, timed from the clips before it. */
  at: number;
  /** Where the line sits in the drawing's choreography (the RAMPS clock). */
  beat: number;
  /** Clip length in seconds (public/landing/doud-voice/<id>.mp3). */
  sec: number;
  /** Breath in seconds between the previous clip ending and this line. */
  gap: number;
  prosody: OmtProsody;
};

/** "Doud" is said "dude". Only the audio text changes; the copy keeps the brand. */
export function omtSpoken(text: string): string {
  return text
    .replace(/\bDoud\b/g, "Dude")
    .replace(/…/g, "...")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"');
}

type LineOpts = {
  placement?: OmtPlacement;
  /** Voice text when the copy needs different punctuation to be said right. Same words. */
  say?: string;
  /** [rate %, pitch Hz, volume %], near neutral: the words carry the feeling. */
  feel?: readonly [rate: number, pitch: number, volume?: number];
};

type Draft = Omit<OmtLine, "at">;

function line(
  id: string,
  speaker: OmtSpeaker,
  text: string,
  beat: number,
  [sec, gap]: readonly [sec: number, gap: number],
  opts: LineOpts = {},
): Draft {
  const [rate, pitch, volume = 0] = opts.feel ?? [0, 0];
  return {
    id,
    text,
    spoken: omtSpoken(opts.say ?? text),
    speaker,
    placement: opts.placement ?? "pill",
    beat,
    sec,
    gap,
    prosody: { rate, pitch, volume },
  };
}

/**
 * Two people up late on one pavilion. The feeling lives in the words, not in the voice:
 * short plain lines for shock, a small "okay" for relief. Delivery stays near neutral.
 * `sec` is each clip's real length; `gap` is the breath before the line.
 */
const DRAFT: readonly Draft[] = [
  line("one-more", "doud", "Oh, one more thing…", 0.03, [2.1, 0], { placement: "big" }),
  line("hey", "you", "Hey Doud!", 0.07, [2.1, 0.5], { placement: "big" }),
  line("help", "doud", "Hey! What can I help you with today?", 0.1, [2.6, 0.2], { placement: "big" }),
  line("stuck", "you", "I’m stuck. This roof just feels flat.", 0.14, [3.3, 0.6]),
  line("lift", "doud", "Hmm. What if we lift one side?", 0.168, [2.7, 0.5], {
    say: "Hmm... What if we lift one side?",
  }),
  line("dip", "you", "I don’t love that. That kills the look. It should dip.", 0.193, [4, 0.2]),
  line("yours", "doud", "Fair. Your dip, then. I’ll keep the slope handy.", 0.222, [3.8, 0.4]),
  line("drape", "you", "Can it drape more? Like fabric on a dress?", 0.252, [3, 0.5]),
  line("ahead", "doud", "Go for it. Your first curve is safe right here.", 0.278, [3.5, 0.3]),
  line("scared", "you", "Will it even stand up? I’m a little scared.", 0.306, [3.1, 0.7]),
  line("check", "doud", "Only one way to know. Let’s check.", 0.33, [2.8, 0.5]),
  line("failed", "you", "Wait. It failed? I broke it.", 0.351, [3.2, 0.9]),
  line("changed", "doud", "You didn’t break it. The deeper drape doubled the load.", 0.376, [3.7, 0.6]),
  line("back", "you", "Can we go back to the one that worked?", 0.404, [2.1, 0.3]),
  line("found", "doud", "Right here. Nothing’s lost.", 0.428, [2.4, 0.3]),
  line("relief", "you", "Okay. Okay, good.", 0.447, [2.1, 0.2]),
  line("cables", "doud", "Want to try the drape again, with cables holding it up?", 0.472, [3.4, 0.7]),
  line("try", "you", "Yes. Try that.", 0.498, [2.1, 0.2]),
  line("eco", "you", "Hang on. Is this environmentally okay? That’s a lot of steel.", 0.528, [4.5, 0.8]),
  line(
    "carbon",
    "doud",
    "Honestly? The steel is 18 tonnes of carbon. Timber or thinner fabric would cut it.",
    0.553,
    [6.2, 0.6],
  ),
  line("timber", "you", "Not the fabric. That’s the whole look. Timber.", 0.585, [3.8, 0.2]),
  line("holds", "doud", "Timber it is, and it holds. I kept the fabric idea, just in case.", 0.612, [4.6, 0.5]),
  line("client", "you", "Oh god, the client’s tomorrow. They’ll ask why the roof changed.", 0.645, [4.6, 0.8]),
  line("where", "doud", "Easy. Here’s exactly where it happened.", 0.678, [3, 0.3]),
  line("render", "you", "Okay. And I need it in the renderer tonight.", 0.71, [2.8, 0.5]),
  line("coming", "doud", "New tool? Sure. I’m coming with you.", 0.735, [3.2, 0.2]),
  line("cut", "you", "And the shop wants cut files. Of course they do.", 0.77, [3.6, 0.5]),
  line("ready", "doud", "Same drawing. Ready to cut.", 0.795, [2.5, 0.3]),
  line("tomorrow", "you", "Thanks, Doud. Really. Same time tomorrow?", 0.835, [3.6, 1]),
  line("bye", "doud", "I’ll be here. Bring the next idea.", 0.862, [2.8, 0.3]),
];

/**
 * The pace the conversation is timed for: a screen every ~5.5 s. At this pace or slower
 * every clip finishes before the next line arrives; faster, the queue catches up.
 */
export const OMT_PACE_VH_PER_SEC = 18;

const FIRST_AT = DRAFT[0].beat;
const LAST_AT = DRAFT[DRAFT.length - 1].beat;

/** Seconds from the first line to each line: previous clip, then a breath. */
const START_SEC = DRAFT.reduce<number[]>((acc, item, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + DRAFT[i - 1].sec + item.gap);
  return acc;
}, []);

const SPAN_SEC = START_SEC[START_SEC.length - 1];

export const OMT_LINES: readonly OmtLine[] = DRAFT.map((item, i) => ({
  ...item,
  at: Math.round((FIRST_AT + ((LAST_AT - FIRST_AT) * START_SEC[i]) / SPAN_SEC) * 10000) / 10000,
}));

/** Sticky track height: long enough that the conversation plays out at OMT_PACE_VH_PER_SEC. */
export const ONE_MORE_THING_TRACK_VH = Math.round(100 + (OMT_PACE_VH_PER_SEC * SPAN_SEC) / (LAST_AT - FIRST_AT));

/** Scroll progress to the drawing's clock: each line's `at` lands on its `beat`. */
const WARP: readonly (readonly [at: number, beat: number])[] = [
  [0, 0],
  ...OMT_LINES.map((item) => [item.at, item.beat] as const),
  [1, 1],
];

function warp(p: number, from: 0 | 1): number {
  const to = from === 0 ? 1 : 0;
  for (let i = 1; i < WARP.length; i++) {
    const a = WARP[i - 1];
    const b = WARP[i];
    if (p <= b[from]) {
      const span = b[from] - a[from];
      return span <= 0 ? b[to] : a[to] + ((b[to] - a[to]) * (p - a[from])) / span;
    }
  }
  return 1;
}

/** The drawing's clock at a scroll progress. */
export function omtBeatTime(progress: number): number {
  return warp(clamp01(progress), 0);
}

/** The scroll progress where the drawing's clock reads `beat`. */
export function omtProgressAt(beat: number): number {
  return warp(clamp01(beat), 1);
}

/** edge-tts flags for a line's prosody. */
export function omtProsodyFlags(p: OmtProsody): { rate: string; pitch: string; volume: string } {
  const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  return { rate: `${sign(p.rate)}%`, pitch: `${sign(p.pitch)}Hz`, volume: `${sign(p.volume)}%` };
}

export const OMT_TITLE = OMT_LINES[0].text;

export const OMT_TOOLS = ["CAD", "Simulation", "Illustration", "Rendering", "Fabrication"] as const;

export const OMT_SPEAKER_LABEL: Record<OmtSpeaker, string> = { you: "You", doud: "Doud" };

export function omtVoiceSrc(item: Pick<OmtLine, "id">): string {
  return `/landing/doud-voice/${item.id}.mp3`;
}

export const OMT_PILL_SOUND_COPY = { blocked: "Tap for sound", muted: "Sound off", on: "Sound on" } as const;

/**
 * Voice queue. Every clip plays to the end, then the next waiting line starts, in script
 * order. At most OMT_QUEUE_MAX lines wait behind the one playing; a fast scroll drops the
 * oldest waiting lines so the voice never falls more than a couple of lines behind.
 */
export const OMT_QUEUE_MAX = 2;

/** Scrolling back further than this clears the queue; small trackpad bounces do not. */
export const OMT_BACKTRACK = 0.004;

/** Lines crossed moving forward from `prev` to `next`, in script order. */
export function omtLinesCrossed(prev: number, next: number): OmtLine[] {
  if (next <= prev) return [];
  return OMT_LINES.filter((item) => prev < item.at && next >= item.at);
}

/** Add crossed lines behind the waiting ones, keeping only the newest `max`. */
export function omtEnqueue(queue: readonly string[], lines: readonly OmtLine[], max = OMT_QUEUE_MAX): string[] {
  const next = [...queue, ...lines.map((item) => item.id)];
  return next.slice(Math.max(0, next.length - max));
}

/** Scrolling back or leaving the section stops the conversation. */
export function omtQueueShouldClear(prev: number, next: number): boolean {
  return next < prev - OMT_BACKTRACK || next <= 0 || next >= 1;
}

/** The line the visitor is hearing: set when its audio actually starts, held between clips. */
export type OmtHeard = { line: OmtLine | null; speaking: boolean };

export type OmtHeardEvent = { type: "playing"; line: OmtLine } | { type: "ended" } | { type: "clear" };

export const OMT_HEARD_NONE: OmtHeard = { line: null, speaking: false };

export function omtHeard(state: OmtHeard, event: OmtHeardEvent): OmtHeard {
  switch (event.type) {
    case "playing":
      return { line: event.line, speaking: true };
    case "ended":
      return state.speaking ? { line: state.line, speaking: false } : state;
    case "clear":
      return OMT_HEARD_NONE;
  }
}

/**
 * The line the caption shows. Sound on: exactly the clip being heard (or the last one
 * heard, until the next clip actually starts). Sound off: the line at the scroll position.
 */
export function omtCaption(soundOn: boolean, heard: OmtHeard, scrollLine: OmtLine | null): OmtLine | null {
  return soundOn ? heard.line : scrollLine;
}

export function omtLineById(id: string): OmtLine | null {
  return OMT_LINES.find((item) => item.id === id) ?? null;
}

/** The line whose window holds `p` (for replaying after the visitor taps sound on). */
export function omtLineAt(p: number): OmtLine | null {
  const i = omtLineIndex(p);
  return i >= 0 ? OMT_LINES[i] : null;
}

export type OmtCue = "wake" | "agree" | "fail" | "rewind" | "branch" | "pin" | "tool";

/** Beat ramps on the drawing's clock (see omtBeatTime). Each eases 0 to 1 across [start, end]. */
const RAMPS = {
  wake: [0.1, 0.12],
  cadIn: [0.132, 0.16],
  stuckMarks: [0.142, 0.165],
  doudSlope: [0.17, 0.19],
  scratch: [0.195, 0.208],
  youDip: [0.203, 0.22],
  agreeDip: [0.224, 0.245],
  drapeSketch: [0.254, 0.274],
  agreeDrape: [0.28, 0.3],
  fear: [0.308, 0.328],
  simIn: [0.318, 0.338],
  simRun: [0.336, 0.352],
  fail: [0.35, 0.362],
  whatChanged: [0.376, 0.398],
  rewind: [0.43, 0.45],
  cableSketch: [0.474, 0.496],
  branch: [0.504, 0.526],
  carbon: [0.555, 0.578],
  timberSketch: [0.587, 0.605],
  timber: [0.614, 0.636],
  illus: [0.645, 0.665],
  why: [0.652, 0.672],
  here: [0.678, 0.695],
  render: [0.712, 0.735],
  fab: [0.772, 0.795],
  assemble: [0.84, 0.865],
  nextIdea: [0.864, 0.9],
} as const satisfies Record<string, readonly [number, number]>;

export type OmtBeat = keyof typeof RAMPS;

export type OmtFrame = Record<OmtBeat, number> & {
  /** Big center lines. */
  oneMore: number;
  hey: number;
  help: number;
  /** Doud pill presence. */
  pill: number;
  /** Roof shape: 0 flat, 1 dip, 2 drape. */
  level: number;
  /** Tool chain position, 0..4 across OMT_TOOLS; each tool is entered by the conversation. */
  toolT: number;
  toolStep: number;
  lineIndex: number;
};

export function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}

/** 0 before `a`, 1 after `b`, linear between. */
export function seg(p: number, a: number, b: number) {
  return clamp01((p - a) / (b - a));
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function inOut(p: number, a: number, b: number, c: number, d: number) {
  return seg(p, a, b) * (1 - seg(p, c, d));
}

export function omtLineIndex(p: number): number {
  let index = -1;
  for (let i = 0; i < OMT_LINES.length; i++) {
    if (p >= OMT_LINES[i].at) index = i;
  }
  return index;
}

/** Tool layer weight: full on its step, crossfades halfway to the next. */
export function omtToolWeight(toolT: number, i: number) {
  return clamp01((0.75 - Math.abs(toolT - i)) / 0.5);
}

export function omtFrame(progress: number): OmtFrame {
  const real = clamp01(progress);
  const p = omtBeatTime(real);
  const beats = {} as Record<OmtBeat, number>;
  for (const key of Object.keys(RAMPS) as OmtBeat[]) {
    const [a, b] = RAMPS[key];
    beats[key] = smooth(seg(p, a, b));
  }
  const toolT = beats.simIn + beats.illus + beats.render + beats.fab;

  return {
    ...beats,
    oneMore: inOut(p, 0.025, 0.04, 0.06, 0.068),
    hey: inOut(p, 0.068, 0.078, 0.092, 0.1),
    help: inOut(p, 0.1, 0.11, 0.126, 0.134),
    pill: inOut(p, 0.015, 0.035, 0.93, 0.96),
    level: beats.agreeDip + beats.agreeDrape - beats.rewind + beats.branch,
    toolT,
    toolStep: Math.round(toolT),
    lineIndex: omtLineIndex(real),
  };
}

type GazeKey = readonly [p: number, x: number, y: number];

/** Where Doud is looking in the 1000 x 600 drawing space. */
const GAZE: readonly GazeKey[] = [
  [0.14, 500, 262],
  [0.17, 690, 214],
  [0.2, 500, 300],
  [0.24, 500, 310],
  [0.27, 500, 356],
  [0.34, 500, 410],
  [0.38, 500, 330],
  [0.43, 500, 310],
  [0.48, 500, 300],
  [0.52, 500, 356],
  [0.56, 850, 392],
  [0.6, 360, 400],
  [0.64, 360, 400],
  [0.68, 450, 545],
  [0.7, 450, 504],
];

export type OmtGaze = { x: number; y: number; o: number };

export function omtGaze(progress: number): OmtGaze {
  const p = omtBeatTime(progress);
  const o = inOut(p, 0.135, 0.155, 0.7, 0.715);
  const first = GAZE[0];
  const last = GAZE[GAZE.length - 1];
  if (p <= first[0]) return { x: first[1], y: first[2], o };
  if (p >= last[0]) return { x: last[1], y: last[2], o };
  for (let i = 1; i < GAZE.length; i++) {
    const b = GAZE[i];
    if (p <= b[0]) {
      const a = GAZE[i - 1];
      const t = smooth(seg(p, a[0], b[0]));
      return { x: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, o };
    }
  }
  return { x: last[1], y: last[2], o };
}

const CUE_BEATS: readonly [OmtCue, OmtBeat][] = [
  ["wake", "wake"],
  ["agree", "agreeDip"],
  ["agree", "agreeDrape"],
  ["fail", "fail"],
  ["rewind", "rewind"],
  ["branch", "branch"],
  ["agree", "timber"],
  ["pin", "here"],
];

/** Effects fire once, forward only, as a beat starts. Each tool change thuds. */
export function omtCuesFired(prev: OmtFrame, next: OmtFrame): OmtCue[] {
  const cues: OmtCue[] = [];
  for (const [cue, key] of CUE_BEATS) {
    if (prev[key] < 0.05 && next[key] >= 0.05) cues.push(cue);
  }
  if (next.toolStep > prev.toolStep) cues.push("tool");
  return cues;
}

/** Linear blend between two SVG paths that share the same commands. */
export function lerpPath(a: string, b: string, t: number): string {
  const nums = /-?\d*\.?\d+/g;
  const bs = b.match(nums) ?? [];
  let i = 0;
  return a.replace(nums, (m) => {
    const from = Number(m);
    const to = Number(bs[i++] ?? m);
    return String(Math.round((from + (to - from) * t) * 10) / 10);
  });
}

/** Blend along a chain of same-command paths by a 0..n level. */
export function chainPath(paths: readonly string[], level: number): string {
  const max = paths.length - 1;
  const l = Math.min(max, Math.max(0, level));
  const i = Math.min(max - 1, Math.floor(l));
  return lerpPath(paths[i], paths[i + 1], l - i);
}

export function chainValue(values: readonly number[], level: number): number {
  const max = values.length - 1;
  const l = Math.min(max, Math.max(0, level));
  const i = Math.min(max - 1, Math.floor(l));
  return values[i] + (values[i + 1] - values[i]) * (l - i);
}
