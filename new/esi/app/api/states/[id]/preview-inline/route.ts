import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getStateForChroniclePreview, loadStateInlinePreviewBytes } from "@/lib/db/states";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

/**
 * Same-origin inline preview for Chronicle time machine (img / canvas).
 * Public + unlisted vaults: anonymous OK (Instagram-style feed).
 * Avoids expired signed URLs and cross-origin img failures.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id?.trim()) {
    return new NextResponse("State ID required", { status: 400 });
  }

  const user = await getCurrentUser();

  try {
    const state = await getStateForChroniclePreview(id, user?.id ?? null);
    if (!state) {
      return new NextResponse(user ? "State not found" : "Unauthorized", {
        status: user ? 404 : 401,
      });
    }

    const inline = await loadStateInlinePreviewBytes(state);
    if (!inline) {
      return new NextResponse("Preview not found", { status: 404 });
    }

    let cacheControl = "private, max-age=120";
    const admin = createSupabaseServiceRoleClient();
    if (admin) {
      const { data: project } = await admin
        .from("projects")
        .select("visibility")
        .eq("id", state.project_id)
        .maybeSingle();
      const vis = String(project?.visibility || "");
      if (vis === "public" || vis === "unlisted") {
        cacheControl = "public, max-age=300, stale-while-revalidate=600";
      }
    }

    return new NextResponse(Buffer.from(inline.bytes), {
      status: 200,
      headers: {
        "Content-Type": inline.mimeType,
        "Cache-Control": cacheControl,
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
