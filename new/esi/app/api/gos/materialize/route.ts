import { NextResponse } from "next/server";
import { parseJsonBody, requireGosVaultReader } from "@/lib/gos/http";
import { getGosMomentById } from "@/lib/gos/moment-store";
import { materializeGosMoment } from "@/lib/gos/materialize";

/** POST /api/gos/materialize — signed URLs to assemble the exact CAD sheet. */
export async function POST(request: Request) {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const vaultId = String(parsed.body.vault_id || "").trim();
  const gate = await requireGosVaultReader(vaultId);
  if (!gate.ok) return gate.response;

  const momentId = String(parsed.body.moment_id || "").trim();
  if (!momentId) {
    return NextResponse.json({ error: "moment_id is required" }, { status: 400 });
  }

  try {
    const moment = await getGosMomentById({
      momentId,
      vaultId: gate.vaultId,
      ownerUserId: gate.user.id,
    });
    if (!moment) {
      return NextResponse.json({ error: "Moment not found" }, { status: 404 });
    }

    const expiresInSec = Number(parsed.body.expires_in_sec ?? 900);
    const result = await materializeGosMoment({
      moment,
      ownerUserId: gate.user.id,
      expiresInSec: Number.isFinite(expiresInSec) ? expiresInSec : 900,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Materialize failed" },
      { status: 400 }
    );
  }
}
