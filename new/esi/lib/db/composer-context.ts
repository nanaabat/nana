import { createSupabaseServerClient } from "@/lib/db/server";
import type { StateLaneKey } from "@/types/state";

/** Soft cap for “context window” visualization (chars + file bytes / 4). */
export const DEFAULT_COMPOSER_CONTEXT_BUDGET_CHARS = 128_000;

export interface ComposerContextMetrics {
  budget_chars: number;
  used_chars: number;
  context_used_ratio: number;
  context_used_pct: number;
  dimension_mix: { d2: number; d3: number };
}

function laneWeight(lane: string | null): { d2: number; d3: number } {
  const k = (lane || "") as StateLaneKey | "";
  if (k === "model") return { d2: 0, d3: 1 };
  if (k === "drawings" || k === "presentation") return { d2: 1, d3: 0 };
  return { d2: 0.5, d3: 0.5 };
}

function classifyFileBytes(
  bytes: number,
  mime: string,
  filename: string
): { d2: number; d3: number } {
  const m = (mime || "").toLowerCase();
  const f = (filename || "").toLowerCase();
  if (
    /\.(png|jpe?g|gif|webp|svg|pdf|ai|psd|indd)$/i.test(f) ||
    m.startsWith("image/") ||
    m === "application/pdf"
  ) {
    return { d2: bytes, d3: 0 };
  }
  if (/\.(3dm|stl|step|stp|iges|igs|obj|fbx|dae)$/i.test(f) || m.includes("rhino")) {
    return { d2: 0, d3: bytes };
  }
  return { d2: bytes * 0.5, d3: bytes * 0.5 };
}

/**
 * Aggregate Chronicle + file payload size into a single “context pressure” score and a 2D/3D mix hint.
 * Intended for composer UI (desktop) — not a hard enforcement limit.
 */
export async function getComposerContextMetricsForProject(
  projectId: string,
  budgetChars: number = DEFAULT_COMPOSER_CONTEXT_BUDGET_CHARS
): Promise<ComposerContextMetrics> {
  const supabase = await createSupabaseServerClient();

  const { data: states, error: sErr } = await supabase
    .from("states")
    .select("id, commit_message, lane_key")
    .eq("project_id", projectId);

  if (sErr) throw new Error(sErr.message);

  const rows = states ?? [];
  let msgChars = 0;
  let lane2 = 0;
  let lane3 = 0;

  for (const r of rows) {
    const msg = r.commit_message != null ? String(r.commit_message) : "";
    msgChars += msg.length;
    const w = laneWeight(r.lane_key != null ? String(r.lane_key) : null);
    lane2 += w.d2;
    lane3 += w.d3;
  }

  const stateIds = rows.map((r) => String(r.id));
  let file2 = 0;
  let file3 = 0;

  const chunkSize = 400;
  for (let i = 0; i < stateIds.length; i += chunkSize) {
    const chunk = stateIds.slice(i, i + chunkSize);
    const { data: files, error: fErr } = await supabase
      .from("state_files")
      .select("file_size_bytes, mime_type, original_filename")
      .in("state_id", chunk);

    if (fErr) throw new Error(fErr.message);

    for (const f of files ?? []) {
      const b = Number(f.file_size_bytes ?? 0);
      const c = classifyFileBytes(b, String(f.mime_type ?? ""), String(f.original_filename ?? ""));
      file2 += c.d2;
      file3 += c.d3;
    }
  }

  const totalLane = lane2 + lane3 || 1;
  const laneMixD2 = lane2 / totalLane;
  const laneMixD3 = lane3 / totalLane;

  const totalFile = file2 + file3 || 1;
  const fileMixD2 = file2 / totalFile;
  const fileMixD3 = file3 / totalFile;

  const d2 = 0.35 * laneMixD2 + 0.65 * fileMixD2;
  const d3 = 0.35 * laneMixD3 + 0.65 * fileMixD3;
  const norm = d2 + d3 || 1;

  const fileBytesAsChars = Math.floor((file2 + file3) / 4);
  const usedChars = msgChars + fileBytesAsChars;
  const ratio = budgetChars > 0 ? Math.min(1, usedChars / budgetChars) : 0;
  const pct = Math.min(100, Math.round(ratio * 100));

  return {
    budget_chars: budgetChars,
    used_chars: usedChars,
    context_used_ratio: ratio,
    context_used_pct: pct,
    dimension_mix: { d2: d2 / norm, d3: d3 / norm },
  };
}
