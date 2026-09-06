import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createProjectVaultTrace,
  listProjectVaultTraces,
} from "@/lib/db/vault-engagement";

/** GET: recent Trace comments on a vault. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }
  try {
    const traces = await listProjectVaultTraces(id, 40);
    return NextResponse.json({ ok: true, traces });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not load traces";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/** POST: leave a Trace (comment, optional overlay JSON). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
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
    const body = (await request.json().catch(() => ({}))) as {
      body?: string;
      overlay?: Record<string, unknown>;
    };
    const trace = await createProjectVaultTrace({
      projectId: id,
      userId: user.id,
      body: String(body.body || ""),
      overlay: body.overlay,
    });
    return NextResponse.json({ ok: true, trace });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not save trace";
    const status = /required|Cannot trace/i.test(msg) ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
