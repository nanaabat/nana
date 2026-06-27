export type CloserId =
  | "capture"
  | "collaborate"
  | "branch"
  | "merge"
  | "compare"
  | "restore"
  | "machine";

export type CloserCamera = {
  scale: number;
  x: number;
  y: number;
  originX?: number;
  originY?: number;
  fill?: boolean;
};

/** How the stage should compose: immersive fill vs contextual chrome. */
export type CloserFocus = "timeline" | "hero" | "split" | "diagram" | "machine";

/** bleed = full canvas + glass overlay nav; framed = inset app card beside nav */
export type CloserLayout = "bleed" | "framed";

/** light = white product renders; ink = dark landing (charcoal shell + white stage + line art) */
export type CloserTone = "light" | "ink";

export type CloserFeature = {
  id: CloserId;
  label: string;
  title: string;
  body: string;
  focus: CloserFocus;
  layout: CloserLayout;
  tone: CloserTone;
  camera: CloserCamera;
};

export const CLOSER_FEATURES: CloserFeature[] = [
  {
    id: "capture",
    label: "Capture",
    title: "Capture.",
    body: "Every save lands on one timeline, v01 through v12, always in order. Nothing gets lost between exports.",
    focus: "timeline",
    layout: "framed",
    tone: "light",
    camera: { scale: 1, x: 0, y: 0, originX: 50, originY: 50, fill: true },
  },
  {
    id: "collaborate",
    label: "Together",
    title: "Together.",
    body: "Your teammate edits the same file live. Their cursor, their changes, on your screen, in real time.",
    focus: "hero",
    layout: "bleed",
    tone: "light",
    camera: { scale: 1, x: 0, y: 0, originX: 50, originY: 50, fill: true },
  },
  {
    id: "branch",
    label: "Branch",
    title: "Branch.",
    body: "Two directions from one save. Explore a roofline change without touching the main line.",
    focus: "diagram",
    layout: "framed",
    tone: "light",
    camera: { scale: 1, x: 0, y: 0, originX: 50, originY: 50, fill: true },
  },
  {
    id: "merge",
    label: "Combine",
    title: "Combine.",
    body: "Fold both updates into one branch, or keep two lines open until you're ready to ship.",
    focus: "diagram",
    layout: "framed",
    tone: "light",
    camera: { scale: 1, x: 0, y: 0, originX: 50, originY: 50, fill: true },
  },
  {
    id: "compare",
    label: "Compare",
    title: "Compare.",
    body: "Two versions side by side. Every changed surface highlighted so you know exactly what moved.",
    focus: "split",
    layout: "bleed",
    tone: "light",
    camera: { scale: 1, x: 0, y: 0, originX: 50, originY: 50, fill: true },
  },
  {
    id: "restore",
    label: "Restore",
    title: "Restore.",
    body: "Scrub back to any checkpoint and restore the whole project: geometry, materials, and metadata.",
    focus: "hero",
    layout: "bleed",
    tone: "light",
    camera: { scale: 1, x: 0, y: 0, originX: 50, originY: 50, fill: true },
  },
  {
    id: "machine",
    label: "Time machine",
    title: "Time machine.",
    body: "Scrub the Chronicle dial. Twelve saves orbit the spindle and the viewport shows your model at every moment.",
    focus: "machine",
    layout: "bleed",
    tone: "light",
    camera: { scale: 1, x: 0, y: 0, originX: 50, originY: 50, fill: true },
  },
];

export const CLOSER_IDS = CLOSER_FEATURES.map((f) => f.id);
