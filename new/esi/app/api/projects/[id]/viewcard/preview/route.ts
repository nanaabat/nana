import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessProjectChronicle } from "@/lib/db/public-chronicle";
import { loadManualVaultViewcardPng } from "@/lib/chronicle/vault-viewcard-manual";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

type RouteContext = { params: Promise<{ id: string }> };

/** Same-origin still or video for manually set vault viewcards (AWS S3). */
export async function GET(_request: Request, context: RouteContext) {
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

  const face = await loadManualVaultViewcardPng(projectId);
  if (!face) return new NextResponse("Viewcard not found", { status: 404 });

  let cacheControl = "private, max-age=120";
  const admin = createSupabaseServiceRoleClient();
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

  return new NextResponse(Buffer.from(face.bytes), {
    status: 200,
    headers: {
      "Content-Type": face.contentType,
      "Cache-Control": cacheControl,
    },
  });
}
