import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { foldPinup } from "@/lib/db/pinups";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; pinupId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, pinupId } = await params;
  const body = (await request.json().catch(() => ({}))) as { confirm_keep_theirs?: boolean };
  try {
    const result = await foldPinup(user, {
      projectId,
      pinupId,
      confirmKeepTheirs: Boolean(body.confirm_keep_theirs),
    });
    const status = result.ok ? 200 : 409;
    return NextResponse.json(result, { status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Fold failed";
    const code = (e as { code?: string }).code;
    if (code === "ZIP_STALE_OURS") {
      return NextResponse.json({ error: msg, code }, { status: 409 });
    }
    const status = /Only owners|permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg, code: code || undefined }, { status });
  }
}
