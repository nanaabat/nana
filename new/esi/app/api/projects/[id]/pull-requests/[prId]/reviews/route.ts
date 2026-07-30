import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { submitPullRequestReview } from "@/lib/db/pull-requests";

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
  const decision = String(body.decision || "").trim().toLowerCase();
  if (decision !== "approved" && decision !== "changes_requested" && decision !== "commented") {
    return NextResponse.json({ error: "Invalid review decision." }, { status: 400 });
  }
  try {
    await submitPullRequestReview(user, {
      projectId,
      prId,
      decision,
      body: body.body ? String(body.body) : null,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to submit review";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

