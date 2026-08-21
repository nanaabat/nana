import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { addPullRequestComment } from "@/lib/db/pull-requests";

/** POST /api/projects/:id/pinups/:pinupId/critiques. Critic notes (not viewer). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; pinupId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, pinupId } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const text = String(body.body || "").trim();
  if (!text) return NextResponse.json({ error: "Critique is required." }, { status: 400 });
  try {
    await addPullRequestComment(user, {
      projectId,
      prId: pinupId,
      body: text,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to save critique";
    const status = /cannot critique|permission/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
