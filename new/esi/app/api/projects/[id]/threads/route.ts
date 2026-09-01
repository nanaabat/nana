import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canGosSealVault, canOpenPr, canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listVaultThreads, createVaultThread } from "@/lib/db/vault-threads";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canReadProject(role)) return NextResponse.json({ error: "Vault not found" }, { status: 404 });

  try {
    const threads = await listVaultThreads(projectId);
    return NextResponse.json({ ok: true, threads });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to list threads";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canOpenPr(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: { title?: string; sheet_ids?: string[] };
  try {
    body = (await request.json()) as { title?: string; sheet_ids?: string[] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const thread = await createVaultThread(user, {
      projectId,
      title: String(body.title || "").trim(),
      sheetIds: body.sheet_ids,
    });
    return NextResponse.json({ ok: true, thread });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to create thread";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
