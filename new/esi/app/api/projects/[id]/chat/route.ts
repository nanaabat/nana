import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createVaultChatMessage, listVaultChatMessages } from "@/lib/db/vault-chat";

function errorStatus(err: unknown): number {
  const status = Number((err as { status?: number } | null)?.status);
  if (status === 400 || status === 403 || status === 404 || status === 503) return status;
  return 500;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await params;
  if (!projectId) return NextResponse.json({ error: "Project ID required" }, { status: 400 });

  try {
    const messages = await listVaultChatMessages(projectId, user);
    return NextResponse.json({ ok: true, messages, viewer_id: user.id });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load vault chat";
    return NextResponse.json({ error: message }, { status: errorStatus(e) });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await params;
  if (!projectId) return NextResponse.json({ error: "Project ID required" }, { status: 400 });

  let body: { body?: string | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const message = await createVaultChatMessage(projectId, user, {
      body: body.body ?? "",
    });
    return NextResponse.json({ ok: true, message });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to send message";
    return NextResponse.json({ error: message }, { status: errorStatus(e) });
  }
}
