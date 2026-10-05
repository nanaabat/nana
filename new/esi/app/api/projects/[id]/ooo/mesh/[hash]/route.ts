import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { assertDisplayMeshHash, isOooDisplayMesh } from "@/lib/chronicle/display-mesh-cas";
import { readDisplayMesh } from "@/lib/db/display-mesh-store";
import { canAccessProjectChronicle } from "@/lib/db/public-chronicle";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string; hash: string }> };

const CACHE = "private, max-age=31536000, immutable";

/** Immutable display-mesh blob. The URL is the content hash, so a repeat view is a cache hit. */
export async function GET(request: Request, context: RouteContext) {
  const { id: projectId, hash: rawHash } = await context.params;
  if (!projectId?.trim()) return new NextResponse("Project id required", { status: 400 });

  let hash: string;
  try {
    hash = assertDisplayMeshHash(rawHash);
  } catch {
    return new NextResponse("Mesh hash required", { status: 400 });
  }

  const user = await getCurrentUser();
  const allowed = await canAccessProjectChronicle(projectId, user?.id ?? null);
  if (!allowed) {
    return new NextResponse(user ? "Not found" : "Unauthorized", { status: user ? 404 : 401 });
  }

  const etag = `"${hash}"`;
  const inm = request.headers.get("if-none-match") || "";
  if (inm.replace(/W\//g, "").includes(hash)) {
    return new NextResponse(null, {
      status: 304,
      headers: { ETag: etag, "Cache-Control": CACHE },
    });
  }

  let forkParentProjectId: string | null = null;
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const { data: projectRow } = await admin
      .from("projects")
      .select("fork_parent_id")
      .eq("id", projectId)
      .maybeSingle();
    const parentId = (projectRow as { fork_parent_id?: string | null } | null)?.fork_parent_id;
    forkParentProjectId = parentId != null ? String(parentId).trim() || null : null;
  }

  const bytes = await readDisplayMesh(projectId, hash, forkParentProjectId);
  if (!bytes || !isOooDisplayMesh(bytes)) return new NextResponse("Model not found", { status: 404 });

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": CACHE,
      ETag: etag,
      "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet, noai, noimageai",
    },
  });
}
