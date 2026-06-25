/** Chronicle demo — timeline beats + lane graph (show, don't tell). */

export type ChronicleRelation =
  | "continue"
  | "branch"
  | "unite"
  | "inherit"
  | "split"
  | "jump"
  | "restore";

export type CadStage = "shell" | "massing" | "door" | "window" | "trim" | "ship";
export type Lane = 0 | 1 | 2;

export type ChronicleBeat = {
  id: string;
  t: number;
  version: number;
  date: string;
  relation: ChronicleRelation;
  cadStage: CadStage;
  pillar: number;
  lane: Lane;
};

export const CHRONICLE_RELATION_LABELS: Record<ChronicleRelation, string> = {
  continue: "Continue",
  branch: "Branch",
  unite: "Unite",
  inherit: "Inherit",
  split: "Split",
  restore: "Restore",
  jump: "Jump",
};

/** Short lane names on the graph */
export const LANE_LABELS: Record<Lane, string> = {
  0: "Main",
  1: "Chassis",
  2: "Display",
};

export const LANE_Y: Record<Lane, number> = { 0: 78, 1: 218, 2: 358 };

export type CadNodeConfig = { variant: "main" | "display" | "chassis" | "merged" | "ship"; stage: CadStage };

/** CAD wireframe at each graph node — the version IS the drawing. */
export function cadForNode(nodeId: string, beat?: ChronicleBeat): CadNodeConfig {
  switch (nodeId) {
    case "n4b":
      return { variant: "chassis", stage: "massing" };
    case "n5":
      return { variant: "display", stage: "window" };
    case "n6":
      return { variant: "merged", stage: beat?.cadStage ?? "trim" };
    case "n9":
      return { variant: "ship", stage: "ship" };
    case "n9b":
      return { variant: "chassis", stage: "massing" };
    default:
      return { variant: "main", stage: beat?.cadStage ?? "shell" };
  }
}

export type TimelineNode = {
  id: string;
  beatId: string;
  x: number;
  y: number;
  lane: Lane;
  t: number;
  version: number;
};

export const TIMELINE_NODES: TimelineNode[] = [
  { id: "n1", beatId: "b1", x: 72, y: 78, lane: 0, t: 0.04, version: 1 },
  { id: "n2", beatId: "b2", x: 168, y: 78, lane: 0, t: 0.18, version: 8 },
  { id: "n3", beatId: "b3", x: 288, y: 78, lane: 0, t: 0.34, version: 15 },
  { id: "n4", beatId: "b4", x: 408, y: 78, lane: 0, t: 0.48, version: 23 },
  { id: "n4b", beatId: "b4", x: 528, y: 218, lane: 1, t: 0.52, version: 24 },
  { id: "n5", beatId: "b5", x: 528, y: 358, lane: 2, t: 0.58, version: 25 },
  { id: "n6", beatId: "b6", x: 648, y: 78, lane: 0, t: 0.7, version: 29 },
  { id: "n7", beatId: "b7", x: 348, y: 78, lane: 0, t: 0.8, version: 19 },
  { id: "n8", beatId: "b8", x: 228, y: 78, lane: 0, t: 0.88, version: 12 },
  { id: "n9", beatId: "b9", x: 828, y: 78, lane: 0, t: 0.96, version: 31 },
  { id: "n9b", beatId: "b9", x: 780, y: 218, lane: 1, t: 0.94, version: 30 },
];

export const TIMELINE_EDGES: Array<{
  id: string;
  from: string;
  to: string;
  kind: "main" | "branch" | "inherit" | "unite" | "jump" | "restore" | "split";
}> = [
  { id: "e1", from: "n1", to: "n2", kind: "main" },
  { id: "e2", from: "n2", to: "n3", kind: "main" },
  { id: "e3", from: "n3", to: "n4", kind: "main" },
  { id: "e4a", from: "n4", to: "n4b", kind: "branch" },
  { id: "e4b", from: "n4", to: "n5", kind: "branch" },
  { id: "e5", from: "n5", to: "n6", kind: "inherit" },
  { id: "e6a", from: "n4b", to: "n6", kind: "unite" },
  { id: "e7", from: "n6", to: "n7", kind: "jump" },
  { id: "e8", from: "n7", to: "n8", kind: "restore" },
  { id: "e9", from: "n8", to: "n9", kind: "split" },
  { id: "e9b", from: "n8", to: "n9b", kind: "split" },
];

export const CHRONICLE_BEATS: ChronicleBeat[] = [
  { id: "b1", t: 0.04, version: 1, date: "Apr 05", relation: "continue", cadStage: "shell", pillar: 0, lane: 0 },
  { id: "b2", t: 0.18, version: 8, date: "Apr 12", relation: "continue", cadStage: "massing", pillar: 1, lane: 0 },
  { id: "b3", t: 0.34, version: 15, date: "Apr 19", relation: "continue", cadStage: "door", pillar: 2, lane: 0 },
  { id: "b4", t: 0.48, version: 23, date: "Apr 26", relation: "branch", cadStage: "window", pillar: 3, lane: 0 },
  { id: "b5", t: 0.58, version: 25, date: "Apr 28", relation: "inherit", cadStage: "window", pillar: 4, lane: 2 },
  { id: "b6", t: 0.7, version: 29, date: "May 10", relation: "unite", cadStage: "trim", pillar: 5, lane: 0 },
  { id: "b7", t: 0.8, version: 19, date: "Apr 22", relation: "jump", cadStage: "door", pillar: 3, lane: 0 },
  { id: "b8", t: 0.88, version: 12, date: "Apr 16", relation: "restore", cadStage: "massing", pillar: 2, lane: 0 },
  { id: "b9", t: 0.96, version: 31, date: "May 17", relation: "split", cadStage: "ship", pillar: 6, lane: 0 },
];

const NODE_MAP = Object.fromEntries(TIMELINE_NODES.map((n) => [n.id, n]));

export function beatAtProgress(progress: number): ChronicleBeat {
  let best = CHRONICLE_BEATS[0]!;
  let bestDist = Infinity;
  for (const beat of CHRONICLE_BEATS) {
    const d = Math.abs(beat.t - progress);
    if (d < bestDist) {
      bestDist = d;
      best = beat;
    }
  }
  return best;
}

export function nodeForBeat(beatId: string, lane?: Lane): TimelineNode | undefined {
  if (lane !== undefined) {
    return TIMELINE_NODES.find((n) => n.beatId === beatId && n.lane === lane);
  }
  return TIMELINE_NODES.find((n) => n.beatId === beatId);
}

export function edgePath(fromId: string, toId: string): string {
  const a = NODE_MAP[fromId]!;
  const b = NODE_MAP[toId]!;
  if (a.lane === b.lane) return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  const midX = (a.x + b.x) / 2;
  return `M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`;
}

export function edgeMidT(fromId: string, toId: string): number {
  const a = NODE_MAP[fromId]!;
  const b = NODE_MAP[toId]!;
  return (a.t + b.t) / 2;
}

export const PILLAR_COUNT = 7;
