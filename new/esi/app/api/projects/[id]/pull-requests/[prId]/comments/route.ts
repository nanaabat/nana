import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { addPullRequestComment } from "@/lib/db/pull-requests";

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
  const text = String(body.body || "").trim();
  if (!text) return NextResponse.json({ error: "Comment is required." }, { status: 400 });
  try {
    await addPullRequestComment(user, {
      projectId,
      prId,
      body: text,
      filePath: body.file_path ? String(body.file_path) : null,
      lineStart: body.line_start ? Number(body.line_start) : null,
      lineEnd: body.line_end ? Number(body.line_end) : null,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to add comment";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

