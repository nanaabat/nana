import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { resolveZip } from "@/lib/db/zips";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; zipId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { zipId } = await params;
  if (!zipId) return NextResponse.json({ error: "Zip ID required" }, { status: 400 });

  let body: { status?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.status !== "accepted" && body.status !== "declined" && body.status !== "conflicted") {
    return NextResponse.json({ error: "status must be accepted, declined, or conflicted" }, { status: 400 });
  }

  const result = await resolveZip({
    userId: user.id,
    zipId,
    status: body.status,
  });

  if (result.error || !result.zip) {
    return NextResponse.json({ error: result.error ?? "Could not resolve Zip" }, { status: 400 });
  }
  return NextResponse.json({ zip: result.zip });
}
