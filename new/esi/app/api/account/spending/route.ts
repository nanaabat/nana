/**
 * On-demand monthly limit for the signed-in account.
 * GET returns the stored cap. POST writes it and reads it back.
 */

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { parseOnDemandLimit } from "@/lib/billing/on-demand-spend";
import { getOnDemandLimit, setOnDemandLimit } from "@/lib/db/on-demand-limits";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const stored = await getOnDemandLimit(user.id);
  return NextResponse.json({ limit: stored.limit, ready: stored.ready, stored: stored.stored });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { limit?: unknown };
  try {
    body = (await request.json()) as { limit?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const limit = parseOnDemandLimit(body.limit);
  if (!limit) {
    return NextResponse.json({ error: "Invalid limit" }, { status: 400 });
  }

  const saved = await setOnDemandLimit(user.id, limit);
  if (!saved.ok) {
    return NextResponse.json(
      { error: saved.missing ? "Spending storage is not ready" : "Could not save" },
      { status: saved.missing ? 503 : 500 }
    );
  }
  return NextResponse.json({ limit: saved.limit, ready: true });
}
