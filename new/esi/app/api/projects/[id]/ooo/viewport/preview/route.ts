import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessProjectChronicle } from "@/lib/db/public-chronicle";
import { loadOooViewportMesh, loadOooViewportPng } from "@/lib/db/ooo-viewport-capture";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Same-origin PNG for time machine / vault reel.
 * Auth matches chronicle read (public vaults anonymous OK; private needs membership).
 * Avoids signed-URL CORS issues when drawing frames to canvas.
 */
export async function GET(request: Request, context: RouteContext) {
  const { id: projectId } = await context.params;
  if (!projectId?.trim()) {
    return new NextResponse("Project id required", { status: 400 });
  }

  const user = await getCurrentUser();
  const allowed = await canAccessProjectChronicle(projectId, user?.id ?? null);
  if (!allowed) {
    return new NextResponse(user ? "Not found" : "Unauthorized", {
      status: user ? 404 : 401,
    });
  }

  const clientEventId = new URL(request.url).searchParams.get("client_event_id")?.trim();
  if (!clientEventId) {
    return new NextResponse("client_event_id required", { status: 400 });
  }

  const url = new URL(request.url);
  const part = url.searchParams.get("part")?.trim().toLowerCase();
  const roleRaw = url.searchParams.get("role")?.trim().toLowerCase();
  const role = roleRaw === "studio" ? "studio" : roleRaw === "witness" ? "witness" : null;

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
    const pathKey =
      part === "mesh"
        ? "mesh_storage_path"
        : role === "studio"
          ? "studio_viewport_storage_path"
          : "viewport_storage_path";
    const path = payload?.[pathKey];
    payloadStoragePath = typeof path === "string" ? path.trim() || null : null;
    const parentId = (projectRow as { fork_parent_id?: string | null } | null)?.fork_parent_id;
    forkParentProjectId = parentId != null ? String(parentId).trim() || null : null;
  }

  if (part === "mesh") {
    const mesh = await loadOooViewportMesh({
      projectId,
      clientEventId,
      payloadStoragePath,
      forkParentProjectId,
    });
    if (!mesh) return new NextResponse("Model not found", { status: 404 });
    return new NextResponse(Buffer.from(mesh.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "private, max-age=120",
      },
    });
  }

  const png = await loadOooViewportPng({
    projectId,
    clientEventId,
    payloadStoragePath,
    forkParentProjectId,
    role,
  });
  if (!png) return new NextResponse("Viewport not found", { status: 404 });

  let cacheControl = "private, max-age=120";
  if (admin) {
    const { data: project } = await admin
      .from("projects")
      .select("visibility")
      .eq("id", projectId)
      .maybeSingle();
    const vis = String(project?.visibility || "");
    if (vis === "public" || vis === "unlisted") {
      cacheControl = "public, max-age=300, stale-while-revalidate=600";
    }
  }

  return new NextResponse(Buffer.from(png.bytes), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": cacheControl,
    },
  });
}
