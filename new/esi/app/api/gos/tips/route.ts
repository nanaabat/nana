import { NextResponse } from "next/server";
import { requireGosVaultReader } from "@/lib/gos/http";
import { listGosLaneTips } from "@/lib/gos/moment-store";
import { GOS_LANE_MAIN } from "@/lib/gos/types";

/** GET /api/gos/tips?vault_id=&lane_key=main — tip moment per sheet on a lane (vault pull). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const vaultId = String(url.searchParams.get("vault_id") || "").trim();
  const gate = await requireGosVaultReader(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const laneKey = String(url.searchParams.get("lane_key") || GOS_LANE_MAIN).trim() || GOS_LANE_MAIN;
    const tips = await listGosLaneTips({
      vaultId: gate.vaultId,
      laneKey,
    });
    return NextResponse.json({
      vault_id: gate.vaultId,
      lane_key: laneKey,
      tips: tips.map((m) => ({
        sheet_key: m.sheet_key,
        moment_id: m.id,
        label: m.label,
        mode: m.mode,
        created_at: m.created_at,
        file_blob_hash: m.manifest && "file_blob_hash" in m.manifest ? m.manifest.file_blob_hash : null,
        total_size: m.manifest && "total_size" in m.manifest ? m.manifest.total_size : null,
      })),
      moments: tips,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to list tips" },
      { status: 500 }
    );
  }
}
