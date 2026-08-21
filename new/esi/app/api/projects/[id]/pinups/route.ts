import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canCritiquePinup, canOpenPr, canReadProject, getProjectRole } from "@/lib/db/project-access";
import { createPinup, listPinups } from "@/lib/db/pinups";
import { isFeatureEnabled } from "@/lib/features/flags";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canReadProject(role)) return NextResponse.json({ error: "Vault not found" }, { status: 404 });
  try {
    const ring = await isFeatureEnabled("vault_pinups", { userId: user.id, email: user.email });
    const pinups_enabled = ring.allowed || ring.reason === "unknown_flag";
    const pinups = pinups_enabled ? await listPinups(projectId, user.id) : [];
    return NextResponse.json({
      ok: true,
      role,
      pinups,
      office_hours: pinups.filter((p) => {
        const st = String(p.status || "");
        return st !== "merged" && st !== "folded" && st !== "closed";
      }),
      pinup_progress: pinups.filter((p) => {
        const st = String(p.status || "");
        return st === "merged" || st === "folded";
      }),
      can_open: canOpenPr(role),
      can_critique: canCritiquePinup(role),
      pinups_enabled,
      office_hours_enabled: pinups_enabled,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to list Office Hours";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    sheet_key?: string;
    source_moment_id?: string;
    title?: string;
    note?: string;
  };
  try {
    const pinup = await createPinup(user, {
      projectId,
      sheetKey: String(body.sheet_key || ""),
      sourceMomentId: String(body.source_moment_id || ""),
      title: String(body.title || ""),
      note: body.note || null,
    });
    return NextResponse.json({ ok: true, pinup, office_hours: pinup }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to open Office Hours";
    const status = /permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
