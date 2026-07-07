import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listProjectChronicle } from "@/lib/db/public-chronicle";

type RouteContext = { params: Promise<{ id: string }> };

/** Authenticated OOO chronicle — same timeline as Rhino History + public explore feed. */
export async function GET(request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  if (!projectId?.trim()) {
    return NextResponse.json({ error: "Project id required" }, { status: 400 });
  }

  const user = await getCurrentUser();
  const url = new URL(request.url);
  const branch = url.searchParams.get("branch");

  try {
    const result = await listProjectChronicle(projectId, {
      userId: user?.id ?? null,
      branchName: branch,
    });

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
