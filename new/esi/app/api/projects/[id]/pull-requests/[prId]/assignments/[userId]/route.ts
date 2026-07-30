import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { unassignPullRequestReviewer } from "@/lib/db/pull-requests";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; prId: string; userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, prId, userId } = await params;
  try {
    await unassignPullRequestReviewer(user, { projectId, prId, reviewerUserId: userId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to remove reviewer assignment";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

