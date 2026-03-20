import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { markStateCurrent } from "@/lib/db/states";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "State ID required" }, { status: 400 });
  }

  try {
    const ok = await markStateCurrent(id, user.id);
    if (!ok) {
      return NextResponse.json({ error: "State not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to restore state";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
