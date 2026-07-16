import { NextResponse } from "next/server";
import { requireGosVaultReader } from "@/lib/gos/http";
import { getGosHeadMoment, listGosMoments } from "@/lib/gos/moment-store";
import { GOS_LANE_MAIN } from "@/lib/gos/types";

/** GET /api/gos/moments?vault_id=&sheet_key=&lane_key=&limit=&head=1 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const vaultId = String(url.searchParams.get("vault_id") || "").trim();
  const gate = await requireGosVaultReader(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const sheetKey = String(url.searchParams.get("sheet_key") || "").trim() || null;
    const laneKey = String(url.searchParams.get("lane_key") || "").trim() || null;
    const headOnly = url.searchParams.get("head") === "1" || url.searchParams.get("head") === "true";
    if (headOnly) {
      if (!sheetKey) {
        return NextResponse.json(
          { error: "sheet_key is required when head=1" },
          { status: 400 }
        );
      }
      const moment = await getGosHeadMoment({
        vaultId: gate.vaultId,
        sheetKey,
        laneKey: laneKey || GOS_LANE_MAIN,
      });
      return NextResponse.json({ moment, lane_key: laneKey || GOS_LANE_MAIN });
    }

    const limit = Number(url.searchParams.get("limit") || 50);
    const moments = await listGosMoments({
      vaultId: gate.vaultId,
      sheetKey,
      laneKey,
      limit,
    });
    return NextResponse.json({ moments });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to list moments" },
      { status: 500 }
    );
  }
}
