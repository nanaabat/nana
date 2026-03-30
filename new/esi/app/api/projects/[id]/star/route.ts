import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { toggleProjectStar } from "@/lib/db/projects";

export async function POST(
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
    const result = await toggleProjectStar(id, user.id);
    if (!result) {
      return NextResponse.json({ error: "Vault not found or cannot be starred" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to toggle star";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
