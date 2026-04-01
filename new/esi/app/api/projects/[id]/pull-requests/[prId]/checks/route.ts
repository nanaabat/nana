import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getPullRequest } from "@/lib/db/pull-requests";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; prId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, prId } = await params;
  try {
    const data = await getPullRequest(projectId, prId, user.id);
    if (!data) return NextResponse.json({ error: "Pull request not found" }, { status: 404 });
    return NextResponse.json({ ok: true, checks: data.checks ?? [] });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load pull request checks";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

