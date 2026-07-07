import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { createMergePlan } from "@/lib/db/merge";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  if (!projectId) return NextResponse.json({ error: "Project ID required" }, { status: 400 });

  const project = await getProjectById(projectId, user.id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const leftStateId = String(body.left_state_id || "").trim();
  const rightStateId = String(body.right_state_id || "").trim();
  if (!leftStateId || !rightStateId) {
    return NextResponse.json({ error: "left_state_id and right_state_id are required" }, { status: 400 });
  }
  if (leftStateId === rightStateId) {
    return NextResponse.json({ error: "Choose two different states for merge planning" }, { status: 400 });
  }

  try {
    const plan = await createMergePlan(user, { projectId, leftStateId, rightStateId });
    return NextResponse.json({ ok: true, merge_request: plan });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to create merge plan";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

