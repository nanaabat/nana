import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getPinupDetail } from "@/lib/db/pinups";

/** GET /api/projects/:id/pinups/:pinupId — Pinup detail + critiques thread. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; pinupId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, pinupId } = await params;
  try {
    const detail = await getPinupDetail(projectId, pinupId, user.id);
    if (!detail) return NextResponse.json({ error: "Pinup not found" }, { status: 404 });
    return NextResponse.json({ ok: true, ...detail });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load Pinup";
    const status = /not found/i.test(msg) ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
