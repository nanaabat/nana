import { NextResponse } from "next/server";
import { listPublicChronicleFrames } from "@/lib/db/public-chronicle";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json({ error: "Project id required" }, { status: 400 });
  }

  try {
    const frames = await listPublicChronicleFrames(id);
    return NextResponse.json({ frames });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not load chronicle" },
      { status: 503 },
    );
  }
}
