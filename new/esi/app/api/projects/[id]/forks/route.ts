import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listMyForksOfProject } from "@/lib/db/projects";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  try {
    const forks = await listMyForksOfProject(user.id, id);
    return NextResponse.json({ forks });
  } catch {
    return NextResponse.json({ error: "Failed to list forks" }, { status: 500 });
  }
}
