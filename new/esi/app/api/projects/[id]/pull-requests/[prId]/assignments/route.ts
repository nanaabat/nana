import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { assignPullRequestReviewer } from "@/lib/db/pull-requests";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; prId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, prId } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const reviewerUserId = String(body.reviewer_user_id || "").trim();
  if (!reviewerUserId) return NextResponse.json({ error: "reviewer_user_id is required." }, { status: 400 });
  try {
    await assignPullRequestReviewer(user, { projectId, prId, reviewerUserId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to assign reviewer";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

