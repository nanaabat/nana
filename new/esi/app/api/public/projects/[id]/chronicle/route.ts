import { NextResponse } from "next/server";
import { listProjectChronicle } from "@/lib/db/public-chronicle";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json({ error: "Project id required" }, { status: 400 });
  }

  try {
    const branch = new URL(request.url).searchParams.get("branch");
    const result = await listProjectChronicle(id, { branchName: branch });
    if (!result) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not load chronicle" },
      { status: 503 },
    );
  }
}
