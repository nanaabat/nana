import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpenPr, getProjectRole } from "@/lib/db/project-access";
import { loadOooViewportPng } from "@/lib/db/ooo-viewport-capture";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

type RouteContext = { params: Promise<{ id: string }> };

/** Same-origin PNG for time machine avoids signed-URL / CORS issues in the browser. */
export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const { id: projectId } = await context.params;
  const role = await getProjectRole(projectId, user.id);
  if (!canOpenPr(role)) return new NextResponse("Not found", { status: 404 });

  const clientEventId = new URL(request.url).searchParams.get("client_event_id")?.trim();
  if (!clientEventId) {
    return new NextResponse("client_event_id required", { status: 400 });
  }

  let payloadStoragePath: string | null = null;
  let forkParentProjectId: string | null = null;
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const [{ data: eventRow }, { data: projectRow }] = await Promise.all([
      admin
        .from("ooo_events")
        .select("payload")
        .eq("project_id", projectId)
        .eq("client_event_id", clientEventId)
        .maybeSingle(),
      admin.from("projects").select("fork_parent_id").eq("id", projectId).maybeSingle(),
    ]);
    const payload =
      eventRow?.payload && typeof eventRow.payload === "object"
        ? (eventRow.payload as Record<string, unknown>)
        : null;
    const path = payload?.viewport_storage_path;
    payloadStoragePath = typeof path === "string" ? path.trim() || null : null;
    const parentId = (projectRow as { fork_parent_id?: string | null } | null)?.fork_parent_id;
    forkParentProjectId = parentId != null ? String(parentId).trim() || null : null;
  }

  const png = await loadOooViewportPng({
    projectId,
    clientEventId,
    payloadStoragePath,
    forkParentProjectId,
  });
  if (!png) return new NextResponse("Viewport not found", { status: 404 });

  return new NextResponse(Buffer.from(png.bytes), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=120",
    },
  });
}
