import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getActivitySummaryBeta } from "@/lib/db/activity";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const project_id = searchParams.get("project_id") ?? undefined;
  const start_date = searchParams.get("start_date") ?? undefined;
  const end_date = searchParams.get("end_date") ?? undefined;

  const user = await getCurrentUser();

  const summary = await getActivitySummaryBeta({
    project_id,
    start_date,
    end_date,
    state_type: "commit",
    userId: user?.id,
  });

  return NextResponse.json(summary, { status: 200 });
}

