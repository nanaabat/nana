export type LaneKey = "model" | "drawings" | "presentation" | "other";

export interface MappedFileInput {
  relativePath: string;
  filename: string;
  extension: string;
  sidecarLaneHint?: LaneKey | null;
}

export interface LaneMappingResult {
  lane: LaneKey;
  confidence: number;
  reasons: string[];
}

const LANE_EXTENSIONS: Record<LaneKey, Set<string>> = {
  model: new Set([".3dm", ".obj", ".fbx"]),
  drawings: new Set([".dwg", ".dxf", ".pdf"]),
  presentation: new Set([".psd", ".ai", ".indd", ".png", ".jpg", ".jpeg"]),
  other: new Set<string>(),
};

const LANE_HINTS: Record<LaneKey, string[]> = {
  model: ["model", "site3d"],
  drawings: ["plan", "section", "elevation"],
  presentation: ["board", "render", "sheet"],
  other: [],
};

export function normalizeExtension(filename: string): string {
  const i = filename.lastIndexOf(".");
  if (i < 0) return "";
  return filename.slice(i).toLowerCase();
}

export function mapFileToLane(input: MappedFileInput): LaneMappingResult {
  if (input.sidecarLaneHint) {
    return { lane: input.sidecarLaneHint, confidence: 0.95, reasons: ["sidecar hint"] };
  }

  const ext = input.extension || normalizeExtension(input.filename);
  const target = `${input.relativePath} ${input.filename}`.toLowerCase();

  const score: Record<LaneKey, number> = {
    model: 0,
    drawings: 0,
    presentation: 0,
    other: 0.01,
  };
  const reasons: Record<LaneKey, string[]> = {
    model: [],
    drawings: [],
    presentation: [],
    other: ["fallback"],
  };

  (["model", "drawings", "presentation"] as const).forEach((lane) => {
    if (LANE_EXTENSIONS[lane].has(ext)) {
      score[lane] += 0.7;
      reasons[lane].push(`extension ${ext}`);
    }
    if (LANE_HINTS[lane].some((hint) => target.includes(hint))) {
      score[lane] += 0.2;
      reasons[lane].push("filename hint");
    }
  });

  const sorted = (Object.keys(score) as LaneKey[])
    .map((k) => ({ lane: k, score: score[k] }))
    .sort((a, b) => b.score - a.score);

  const top = sorted[0];
  const second = sorted[1];
  if (!top || top.score <= 0.01) return { lane: "other", confidence: 0.2, reasons: ["no strong match"] };
  if (second && Math.abs(top.score - second.score) < 0.001) {
    return { lane: "other", confidence: 0.25, reasons: ["tie between lanes"] };
  }

  return {
    lane: top.lane,
    confidence: Math.min(1, top.score),
    reasons: reasons[top.lane].length ? reasons[top.lane] : ["heuristic match"],
  };
}
