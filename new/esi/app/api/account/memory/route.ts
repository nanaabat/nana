import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { deleteShapeCopiesForUser, enqueueRecentShapeCopies } from "@/lib/db/geometry-training";
import { recordSeatMemory, seatAllowanceForUser } from "@/lib/db/seat-memory";
import { ESI_LEGAL } from "@/lib/legal/esi-legal";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const allowance = await seatAllowanceForUser(user.id);
  return NextResponse.json({ ok: true, allowance });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.consent === "grant" || body.consent === "revoke") {
    const { createSupabaseServiceRoleClient } = await import("@/lib/db/service-role");
    const admin = createSupabaseServiceRoleClient();
    if (!admin) return NextResponse.json({ error: "Memory storage is not configured." }, { status: 503 });
    const grant = body.consent === "grant";
    const row = grant
      ? {
          user_id: user.id,
          granted_at: new Date().toISOString(),
          revoked_at: null,
          shape_copy: true,
          terms_version: ESI_LEGAL.version,
        }
      : { user_id: user.id, revoked_at: new Date().toISOString(), shape_copy: false };
    const { error } = await admin.from("ooo_training_consent").upsert(row);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (grant) await enqueueRecentShapeCopies(user.id);
    else await deleteShapeCopiesForUser(user.id);
    return NextResponse.json({ ok: true });
  }
  const saved = await recordSeatMemory({
    userId: user.id,
    surface: String(body.surface || ""),
    action: String(body.action || ""),
    projectId: typeof body.projectId === "string" ? body.projectId : null,
    byteSize: typeof body.byteSize === "number" ? body.byteSize : null,
    training: body.training === true,
  });
  if (!saved.ok) return NextResponse.json({ error: saved.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
