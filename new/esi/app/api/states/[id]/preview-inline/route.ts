import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getStateByIdForMember, loadStateInlinePreviewBytes } from "@/lib/db/states";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

/**
 * Same-origin inline preview for Chronicle time machine (img / canvas).
 * Avoids expired signed URLs and cross-origin img failures.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  if (!id?.trim()) {
    return new NextResponse("State ID required", { status: 400 });
  }

  try {
    const state = await getStateByIdForMember(id, user.id);
    if (!state) {
      return new NextResponse("State not found", { status: 404 });
    }

    const inline = await loadStateInlinePreviewBytes(state);
    if (!inline) {
      return new NextResponse("Preview not found", { status: 404 });
    }

    return new NextResponse(Buffer.from(inline.bytes), {
      status: 200,
      headers: {
        "Content-Type": inline.mimeType,
        "Cache-Control": "private, max-age=120",
      },
    });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to load preview";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return new NextResponse(message, { status: 500 });
  }
}
