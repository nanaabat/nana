import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createProjectMessage, listProjectMessages } from "@/lib/db/project-messages";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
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
    const messages = await listProjectMessages(id, user.id);
    return NextResponse.json({ messages });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to load project messages";
    const status = /not found/i.test(raw) ? 404 : 500;
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("refresh")
      : raw;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  let body: { body?: string | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const message = await createProjectMessage(id, user, {
      body: body.body ?? "",
    });
    return NextResponse.json({ message });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to create project message";
    const status = /not found/i.test(raw) ? 404 : /required/i.test(raw) ? 400 : 500;
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status });
  }
}
