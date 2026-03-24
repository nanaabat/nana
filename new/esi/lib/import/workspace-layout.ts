import type { LaneKey } from "@/lib/import/lane-mapping";

export interface CommitIntentFile {
  relative_path: string;
  filename: string;
  extension: string;
  lane: LaneKey;
  confidence: number;
  reasons: string[];
}

export interface DeterministicLayoutRow {
  source: string;
  target: string;
  lane: LaneKey;
}

function slugify(s: string): string {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function buildDeterministicLayout(params: {
  projectTitle: string;
  stateLabel: string;
  files: CommitIntentFile[];
}): DeterministicLayoutRow[] {
  const project = slugify(params.projectTitle || "project");
  const state = slugify(params.stateLabel || "state");

  return params.files
    .slice()
    .sort((a, b) => a.relative_path.localeCompare(b.relative_path))
    .map((f, idx) => {
      const ext = f.extension || "";
      const base = `primary${ext}`;
      const suffix = idx.toString().padStart(2, "0");
      const target = `workspace/${project}/${state}/${f.lane}/${base.replace(ext, `-${suffix}${ext}`)}`;
      return { source: f.relative_path, target, lane: f.lane };
    });
}
