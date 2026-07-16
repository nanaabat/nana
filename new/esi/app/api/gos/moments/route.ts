import { NextResponse } from "next/server";
import { requireGosVaultReader } from "@/lib/gos/http";
import { getGosHeadMoment, listGosMoments } from "@/lib/gos/moment-store";

/** GET /api/gos/moments?vault_id=&sheet_key=&limit=&head=1 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const vaultId = String(url.searchParams.get("vault_id") || "").trim();
  const gate = await requireGosVaultReader(vaultId);
  if (!gate.ok) return gate.response;

  try {
    const sheetKey = String(url.searchParams.get("sheet_key") || "").trim() || null;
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
        ownerUserId: gate.user.id,
        sheetKey,
      });
      return NextResponse.json({ moment });
    }

    const limit = Number(url.searchParams.get("limit") || 50);
    const moments = await listGosMoments({
      vaultId: gate.vaultId,
      ownerUserId: gate.user.id,
      sheetKey,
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
