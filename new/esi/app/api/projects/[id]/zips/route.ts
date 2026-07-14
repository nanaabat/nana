import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listZipsForProject, proposeZip } from "@/lib/db/zips";
import { mintOooCoreToken } from "@/lib/ooo/core-token";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!id) return NextResponse.json({ error: "Project ID required" }, { status: 400 });

  try {
    const zips = await listZipsForProject(id, user.id, "both");
    return NextResponse.json({ zips });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to list zips" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!id) return NextResponse.json({ error: "Project ID required" }, { status: 400 });

  let body: {
    title?: string;
    note?: string;
    child_head_record_id?: string;
    parent_base_record_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const result = await proposeZip({
    userId: user.id,
    childProjectId: id,
    title: body.title,
    note: body.note,
    childHeadRecordId: body.child_head_record_id,
    parentBaseRecordId: body.parent_base_record_id,
    coreToken: mintOooCoreToken(user.id),
  });

  if (result.error || !result.zip) {
    return NextResponse.json({ error: result.error ?? "Could not propose Zip" }, { status: 400 });
  }
  return NextResponse.json({ zip: result.zip }, { status: 201 });
}
